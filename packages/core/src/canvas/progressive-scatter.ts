// The canvas' path for big scatter series (Epic E, #28; cause C in docs/reports/performance.md).
// An exact frame of 10 M points costs the main thread about a second: projecting every point and
// aggregating it per device pixel. So, past a number of points (the painter's `progressive`
// option), and when the points outnumber the plot's pixels (the dense case the level of detail
// already paints per pixel: opaque squares of one size in one grid, and since Issue #13 any other
// look, round or translucent points, a series at a time, `ScatterPlan.blend`):
//
// - the exact frame is painted a chunk of points at a time across frames, straight from the
//   stored values into the density grid (no projected copy), within a budget per frame, the
//   newest view first; when it is complete it is put at once, so it is the same picture as the
//   direct paint (tested), and the page keeps answering input between the chunks;
// - gesture steps are drawn from real points through the scatter index (`gesture-scatter.ts`,
//   Epic F): every point in view when they fit a budget, a stable uniform sample otherwise; until
//   the index is ready, from a density pyramid built once per data in idle time
//   (`density/density-pyramid.ts`, cells of at most a device pixel), or the last picture moved.
import type { ChartData, StoredSeries } from "../data/create-chart-data.ts";
import {
    addDensityValues,
    createDensityAccumulator,
    type DensityAccumulator,
    type DensityGrid,
    densityOf,
} from "../density/density-grid.ts";
import {
    createPyramidBuilder,
    type DensityPyramid,
    type PyramidBuilder,
    pyramidGrid,
} from "../density/density-pyramid.ts";
import type { ChartView } from "../engine/engine-types.ts";
import { type IdleHost, runWhenIdle } from "../engine/run-when-idle.ts";
import { pointScale } from "../scale/point-scale.ts";
import { axisLine } from "./axis-line.ts";
import {
    type RasterRegion,
    type Rgba,
    rasterCounts,
    shapeMask,
} from "./raster-points.ts";
import type {
    ChartTokens,
    PointShape,
    SeriesTokens,
} from "./read-chart-tokens.ts";

/** From this many points the canvas paints scatter progressively (the default `progressive`). */
export const PROGRESSIVE_POINTS = 2_000_000;
/** A chunk's work per frame, ms: the frame keeps room for the page's own. */
export const CHUNK_BUDGET_MS = 8;
/** Points between two checks of the budget. */
const CHECK_EVERY = 1 << 15;

/** One series of a progressive paint. */
interface PlannedSeries {
    readonly stored: StoredSeries;
    readonly color: Rgba;
}

/** One series' look where the points are blended (round, translucent, or of their own size). */
export interface BlendLook {
    readonly color: Rgba;
    /** 0–1, times the colour's alpha */
    readonly opacity: number;
    /** side or diameter, CSS pixels */
    readonly size: number;
    readonly shape: PointShape;
}

/** What a progressive frame draws: the series, their look, the region of the plot. */
export interface ScatterPlan {
    readonly series: readonly PlannedSeries[];
    readonly points: number;
    /** the points' side, CSS pixels (the largest, where they differ) */
    readonly size: number;
    /** the plot in device pixels */
    readonly region: Omit<RasterRegion, "pixels">;
    readonly colors: readonly Rgba[];
    /**
     * Absent: every series is opaque squares of one size, aggregated in one grid (each pixel the
     * last series covering it). Present: a look per series; each series is counted in the grid on
     * its own and blended over the ones before it (`rasterCounts`), into the frame's pixels.
     */
    readonly blend?: readonly BlendLook[];
}

/** Blends a series' grid over a picture's pixels (`gain`: a sampled step's one point in so many). */
export function blendCounts(
    plan: ScatterPlan,
    pixels: Uint8ClampedArray,
    grid: DensityGrid,
    look: BlendLook,
    scaleX: number,
    gain = 1,
): void {
    rasterCounts(
        { ...plan.region, pixels },
        grid,
        shapeMask(look.shape, look.size * scaleX),
        look.color,
        look.opacity,
        gain,
    );
}

/** A picture's pixels for a plan's region, cleared: `reuse` when it fits. */
export function blendPixels(
    plan: ScatterPlan,
    reuse?: Uint8ClampedArray,
): Uint8ClampedArray {
    const length = plan.region.width * plan.region.height * 4;
    if (reuse && reuse.length === length) {
        reuse.fill(0);
        return reuse;
    }
    return new Uint8ClampedArray(length);
}

/**
 * The plan of a view, or undefined when it is not for the progressive path: not every series a
 * stored scatter of one point size (none sized), fewer points than `threshold`, or fewer than
 * the plot's pixels.
 */
export function planScatter(
    view: ChartView,
    data: ChartData,
    tokens: ChartTokens,
    colorOf: (seriesId: string) => Rgba | undefined,
    opacityOf: (seriesId: string) => number,
    scaleX: number,
    scaleY: number,
    threshold: number,
): ScatterPlan | undefined {
    if (view.series.length === 0 || view.series.length >= 256) return undefined;
    let size: number | undefined;
    let points = 0;
    /** every series opaque squares of one size */
    let plain = true;
    const series: PlannedSeries[] = [];
    const looks: BlendLook[] = [];
    for (const entry of view.series) {
        // a sized scatter (bubbles) has a radius per point: the paths draw it
        if (entry.kind !== "scatter" || entry.sizeRange) return undefined;
        const own: SeriesTokens | undefined = tokens.series[entry.seriesId];
        const color = colorOf(entry.seriesId);
        const stored = data.get(entry.seriesId);
        if (!own || !color || !stored) return undefined;
        const opacity = opacityOf(entry.seriesId);
        if (
            own.pointShape !== "square" ||
            color[3] * opacity < 1 ||
            (size !== undefined && own.pointSize !== size)
        ) {
            plain = false;
        }
        size = Math.max(size ?? 0, own.pointSize);
        points += stored.length;
        series.push({ stored, color });
        looks.push({
            color,
            opacity,
            size: own.pointSize,
            shape: own.pointShape,
        });
    }
    if (points < threshold || size === undefined) return undefined;
    const { plot } = view;
    const x = Math.round(plot.x * scaleX);
    const y = Math.round(plot.y * scaleY);
    const width = Math.round((plot.x + plot.width) * scaleX) - x;
    const height = Math.round((plot.y + plot.height) * scaleY) - y;
    if (width <= 0 || height <= 0) return undefined;
    // the plot must hold more points than pixels, as for the level of detail
    if (points < width * height) return undefined;
    return {
        series,
        points,
        size,
        region: { x, y, width, height },
        colors: series.map((entry) => entry.color),
        ...(plain ? {} : { blend: looks }),
    };
}

/** An exact frame being painted a chunk at a time. */
export interface ProgressiveFrame {
    /** adds points until `stop()`; true when every point is in */
    step(stop: () => boolean): boolean;
    /**
     * the grid so far (complete once `step` returned true); a blended plan's: the grid of the
     * series under way, the ones before it being in `pixels` already
     */
    grid(): DensityGrid;
    /** a blended plan's picture so far: the series complete, each over the ones before */
    readonly pixels?: Uint8ClampedArray;
    /** the occupied cells so far, every series' together */
    cells(): number;
    readonly plan: ScatterPlan;
}

/** Starts the exact frame of a view: its points go into the grid in `step`s. */
export function startProgressiveFrame(
    view: ChartView,
    plan: ScatterPlan,
    scaleX: number,
    scaleY: number,
    reuse?: DensityGrid,
    /** a blended plan's pixels of an earlier frame, to write into again */
    reusePixels?: Uint8ClampedArray,
): ProgressiveFrame | undefined {
    // the series' axes (the plan holds the view's series, in order)
    // (a point on a band axis is in the middle of its band)
    const axes = view.series.map((series) => {
        const x = view.axisBy[series.xAxisId]?.scale;
        const y = view.axisBy[series.yAxisId]?.scale;
        return x && y ? { x: pointScale(x), y: pointScale(y) } : undefined;
    });
    if (axes.includes(undefined)) return undefined;
    const { blend } = plan;
    const targetOf = (index: number, grid?: DensityGrid) =>
        createDensityAccumulator(
            plan.region,
            scaleX,
            scaleY,
            blend ? (blend[index]?.size ?? plan.size) : plan.size,
            grid,
        );
    let target: DensityAccumulator = targetOf(0, reuse);
    const pixels = blend ? blendPixels(plan, reusePixels) : undefined;
    let cells = 0;
    let current = 0;
    let cursor = 0;
    return {
        plan,
        grid: () => densityOf(target),
        cells: () => cells + target.occupied,
        ...(pixels ? { pixels } : {}),
        step(stop) {
            while (current < plan.series.length) {
                const { stored } = plan.series[current] as PlannedSeries;
                const axis = axes[current] as {
                    x: { map(value: number): number };
                    y: { map(value: number): number };
                };
                while (cursor < stored.length) {
                    const end = Math.min(stored.length, cursor + CHECK_EVERY);
                    addDensityValues(
                        target,
                        stored.x,
                        stored.y,
                        cursor,
                        end,
                        axis.x,
                        axis.y,
                        blend ? 1 : current + 1,
                    );
                    cursor = end;
                    if (cursor < stored.length && stop()) return false;
                }
                if (blend && pixels) {
                    // the series is whole: blended over the ones before, its grid let go
                    const grid = densityOf(target);
                    blendCounts(
                        plan,
                        pixels,
                        grid,
                        blend[current] as BlendLook,
                        scaleX,
                    );
                    cells += grid.occupied;
                    if (current + 1 < plan.series.length) {
                        target = targetOf(current + 1, grid);
                    } else {
                        target.occupied = 0;
                    }
                }
                current += 1;
                cursor = 0;
            }
            return true;
        },
    };
}

/**
 * The density pyramid of a plan's series, built once per data in the host's idle time; `get`
 * hands it back once built for these very series (undefined meanwhile).
 */
export function createPyramidCache(host: IdleHost) {
    let key: readonly StoredSeries[] = [];
    let builder: PyramidBuilder | undefined;
    let cancel: (() => void) | undefined;
    const same = (series: readonly PlannedSeries[]) =>
        series.length === key.length &&
        series.every((entry, index) => entry.stored === key[index]);
    return {
        /** the pyramid of these series if built; starts building it otherwise */
        get(plan: ScatterPlan): DensityPyramid | undefined {
            if (same(plan.series)) return builder?.pyramid;
            cancel?.();
            key = plan.series.map((entry) => entry.stored);
            let minX = Number.POSITIVE_INFINITY;
            let maxX = Number.NEGATIVE_INFINITY;
            let minY = Number.POSITIVE_INFINITY;
            let maxY = Number.NEGATIVE_INFINITY;
            for (const { stored } of plan.series) {
                if (!stored.extent) continue;
                minX = Math.min(minX, stored.extent.x[0]);
                maxX = Math.max(maxX, stored.extent.x[1]);
                minY = Math.min(minY, stored.extent.y[0]);
                maxY = Math.max(maxY, stored.extent.y[1]);
            }
            if (!(minX <= maxX && minY <= maxY)) {
                builder = undefined;
                return undefined;
            }
            const building = createPyramidBuilder(key, {
                minX,
                maxX,
                minY,
                maxY,
            });
            builder = building;
            cancel = runWhenIdle(host, (stop) => {
                if (!building.prepare(stop)) return false;
                cancel = undefined;
                return true;
            });
            return undefined;
        },
        destroy() {
            cancel?.();
            cancel = undefined;
            builder = undefined;
            key = [];
        },
    };
}

/** A gesture frame from the pyramid: a density grid of the plan's region, at the view's axes. */
export function pyramidFrame(
    pyramid: DensityPyramid,
    view: ChartView,
    plan: ScatterPlan,
    scaleX: number,
    scaleY: number,
    reuse?: DensityGrid,
): DensityGrid | undefined {
    const first = view.series[0];
    // (a blended plan has no pyramid frame: the pyramid keeps one series per cell)
    if (!first || plan.blend) return undefined;
    // every series on the same axes (the pyramid is one data space)
    if (
        view.series.some(
            (series) =>
                series.xAxisId !== first.xAxisId ||
                series.yAxisId !== first.yAxisId,
        )
    ) {
        return undefined;
    }
    const xAxis = view.axisBy[first.xAxisId];
    const yAxis = view.axisBy[first.yAxisId];
    // the cells are placed on straight lines: linear and time axes only (a log axis previews)
    const straight = (kind: string | undefined) =>
        kind === "linear" || kind === "time";
    if (!straight(xAxis?.scale.kind) || !straight(yAxis?.scale.kind)) {
        return undefined;
    }
    const x = xAxis && axisLine(xAxis);
    const y = yAxis && axisLine(yAxis);
    if (!x || !y) return undefined;
    return pyramidGrid(
        pyramid,
        plan.region,
        x,
        y,
        scaleX,
        scaleY,
        plan.size,
        reuse,
    );
}
