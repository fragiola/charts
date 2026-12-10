// The view: everything a renderer draws, computed from the model's state, the data and the size.
// Memoised at two levels: the whole view (the same object while nothing changed), and each axis
// and series (an axis is rebuilt when its domain or range changes; a series' geometry only when
// its data revision, its descriptor or one of its axes changed). A zoom on one axis recomputes
// only the series drawn on it.
import {
    identityTransform,
    pointTransform,
    sameTransform,
    scaleTransform,
    type ViewTransform,
} from "../coord/view-transform.ts";
import { createPathData } from "../curve/create-path-data.ts";
import type { Curve } from "../curve/curve.ts";
import type { AreaBase } from "../curve/trace-area.ts";
import { baseColumnOf } from "../data/base-column.ts";
import type { ChartData, StoredSeries } from "../data/create-chart-data.ts";
import type { SeriesData } from "../data/series-data.ts";
import {
    DEFAULT_SIZE_RANGE,
    sizeColumnOf,
    sizeMaxOf,
} from "../data/size-column.ts";
import { swappedSeriesOf } from "../data/swapped-series.ts";
import { downsampleMinMax } from "../downsample/downsample-min-max.ts";
import {
    createGrowingMinMaxIndex,
    createMinMaxIndex,
    type GrowingMinMaxIndex,
    type MinMaxIndex,
} from "../downsample/min-max-index.ts";
import {
    type AnnotationView,
    annotationViews,
} from "../geometry/annotation-views.ts";
import { areaPath } from "../geometry/area-path.ts";
import {
    type BandLayout,
    type BarRect,
    barRects,
} from "../geometry/bar-rects.ts";
import { type Direction, inlineRange } from "../geometry/inline-range.ts";
import { linePath } from "../geometry/line-path.ts";
import { projectPoints } from "../geometry/project-points.ts";
import { projectRules, traceRules } from "../geometry/rule-segments.ts";
import type { ChartLayout, LayoutInput } from "../marks/chart-layout.ts";
import {
    type BufferView,
    createBufferView,
} from "../marks/create-buffer-view.ts";
import type { MarkBuffers } from "../marks/mark-buffers.ts";
import {
    barBuffers,
    ruleBuffers,
    seriesBuffers,
} from "../marks/series-buffers.ts";
import { seriesRadii } from "../marks/series-radii.ts";
import {
    type BarOrientation,
    barOrientation,
    seriesOrientation,
} from "../model/bar-orientation.ts";
import type {
    Annotation,
    AxisDescriptor,
    ChartState,
    SeriesDescriptor,
} from "../model/chart-types.ts";
import type { ChartModel } from "../model/create-chart-model.ts";
import { BAND_PADDING, bandPaddingOf } from "../scale/band-middle.ts";
import { createBandScale } from "../scale/create-band-scale.ts";
import { createLinearScale } from "../scale/create-linear-scale.ts";
import { createLogScale } from "../scale/create-log-scale.ts";
import { createTimeScale } from "../scale/create-time-scale.ts";
import type { Range } from "../scale/range.ts";
import { widenDomain } from "../scale/widen-domain.ts";
import { seriesStacks, stackNameOf } from "../stack/series-stacks.ts";
import type { StackedColumn } from "../stack/stack-series.ts";
import { type AlignedTicks, alignedTicks } from "../tick/aligned-ticks.ts";
import { linearTicks } from "../tick/linear-ticks.ts";
import { type BarInterval, timeBarSpan } from "../tick/time-bar-span.ts";
import { timeTicks, type WeekStart } from "../tick/time-ticks.ts";
import {
    LOCAL_TIME_ZONE,
    resolveTimeZone,
} from "../time-zone/resolve-time-zone.ts";
import { setBarSource } from "./bar-anchor.ts";
import type {
    AxisView,
    ChartView,
    Insets,
    PlotRect,
    SeriesView,
    Tick,
    ViewStats,
} from "./engine-types.ts";
import { pointPixels } from "./point-pixels.ts";

export interface ViewLayout {
    readonly width: number;
    readonly height: number;
    readonly insets: Insets;
    readonly direction: Direction;
}

/** Pixels per tick, by dimension: about one tick per 80 px across, per 40 px down. */
const TICK_SPACING = { x: 80, y: 40 } as const;

const EMPTY_BARS: readonly BarRect[] = Object.freeze([]);
const EMPTY_POINTS = new Float32Array();
/** The kinds the cartesian view draws itself; a layout draws the others. */
const SERIES_VIEW_KINDS = new Set(["line", "area", "scatter", "bar", "rule"]);
const FALLBACK_DOMAIN: Range = [0, 1];
const NO_ANNOTATIONS: readonly Annotation[] = Object.freeze([]);
const NO_ANNOTATION_VIEWS: readonly AnnotationView[] = Object.freeze([]);
/** A band axis' outer padding when its descriptor names none. */
const BAND_PADDING_OUTER = 0.1;

/**
 * A bar series' rectangles in the space of its axes (band places and values), and their
 * buffers: made when the bars, their data or their axes' descriptors change, never on a zoom.
 */
interface BarLayout {
    readonly rects: readonly BarRect[];
    readonly orientation: BarOrientation;
    buffers?: MarkBuffers;
}

/**
 * A series with nothing to draw yet (added before its data, or on axes it has no marks for):
 * no rectangle, and the same empty buffers for every one (the object is frozen: nothing is
 * cached on it).
 */
const NO_BARS: BarLayout = Object.freeze({
    rects: EMPTY_BARS,
    orientation: "vertical" as const,
    buffers: barBuffers(EMPTY_BARS),
});

/** A value as it is: the bars' own space. */
const AS_IS = { map: (value: number) => value };
/** On a log axis: a value it has no place for (zero, a negative one) is no bar. */
const POSITIVE = {
    map: (value: number) => (value > 0 ? value : Number.NaN),
};

interface AxisEntry {
    readonly key: readonly unknown[];
    readonly view: AxisView;
}

/** A sized scatter's sizes on the chart's size scale (Issue #59). */
interface SizeScale {
    readonly column: Float64Array;
    /** the largest `|size|` of the chart's sized series */
    readonly max: number;
    /** the radius bounds, CSS pixels */
    readonly range: readonly [number, number];
}

interface SeriesEntry {
    readonly key: readonly unknown[];
    readonly view: SeriesView;
    /** the values the view was made from */
    readonly stored: StoredSeries | undefined;
}

const sameKey = (a: readonly unknown[], b: readonly unknown[]) =>
    a.length === b.length &&
    a.every((value, index) => Object.is(value, b[index]));

/** Series at least this long get a min-max block index (built once, on first use). */
const INDEXED_LENGTH = 100_000;
/**
 * By columns that are not a stored series (a stacked series' edge, new with its stack); null:
 * the series has gaps.
 */
const minMaxIndexes = new WeakMap<SeriesData, MinMaxIndex | null>();
/** By a stored series' lineage: its index grows with the series, a `set` starts a new one. */
const growingIndexes = new WeakMap<object, GrowingMinMaxIndex>();

function minMaxIndexOf(source: SeriesData): MinMaxIndex | undefined {
    if (source.x.length < INDEXED_LENGTH) return undefined;
    if ("lineage" in source) {
        const stored = source as StoredSeries;
        let growing = growingIndexes.get(stored.lineage);
        if (!growing) {
            growing = createGrowingMinMaxIndex();
            growingIndexes.set(stored.lineage, growing);
        }
        return growing.of(stored.y, stored.first);
    }
    let index = minMaxIndexes.get(source);
    if (index === undefined) {
        index = createMinMaxIndex(source) ?? null;
        minMaxIndexes.set(source, index);
    }
    return index ?? undefined;
}

/** The points a line needs past each edge of the plot to draw the segment that enters it. */
const edgeMargin = (curve: Curve) => (curve === "monotone" ? 2 : 1);

/**
 * Whether a line's or an area's picture is the same after its series grew: the points appended
 * (and a last point that `update` may have changed) are past the shown x range, which already
 * ended inside the series. Its view is then kept as it is: an append costs a chart that is
 * scrolled back nothing.
 */
function untouched(
    previous: SeriesEntry,
    key: readonly unknown[],
    stored: StoredSeries | undefined,
    xAxis: AxisView,
): boolean {
    const before = previous.stored;
    const [descriptor, , , , , , stack] = key as [
        SeriesDescriptor,
        ...unknown[],
    ];
    if (
        !before ||
        !stored ||
        stack !== undefined ||
        (descriptor.kind !== "line" && descriptor.kind !== "area") ||
        descriptor.orientation === "horizontal" ||
        xAxis.scale.kind === "band" ||
        !stored.sorted ||
        before.lineage !== stored.lineage ||
        before.first !== stored.first ||
        before.length < 2 ||
        stored.length < before.length
    ) {
        return false;
    }
    // every part of the key but the revision is the same
    if (!key.every((value, i) => i === 2 || Object.is(value, previous.key[i])))
        return false;
    // the points the picture is drawn from past the range's end (`visibleRange`) were all there
    // before, and none is the last one, which `update` may have changed
    const [from, to] = xAxis.domain;
    const limit = Math.max(from, to);
    let needed = edgeMargin(descriptor.curve ?? "linear");
    for (
        let i = before.length - 2;
        i >= 0 && (before.x[i] as number) > limit;
        i--
    ) {
        if (descriptor.connectGaps && Number.isNaN(before.y[i])) continue;
        needed -= 1;
        if (needed === 0) return true;
    }
    return false;
}

function buildAxis(
    axis: AxisDescriptor,
    domain: Range,
    zoomed: boolean,
    range: Range,
    length: number,
    /** the chart's zone, for a time axis with none of its own */
    timeZone: string,
    /** the chart's first day of the week, for a time axis with none of its own */
    weekStart: WeekStart,
    /** a linear axis' domain and ticks on another axis' gridlines (`alignTicks`) */
    aligned: AlignedTicks | undefined,
): AxisView {
    // the tick density follows the plot's pixels, unless the axis says how many
    const count =
        axis.tickCount ??
        Math.max(2, Math.round(length / TICK_SPACING[axis.dimension]));
    if (axis.scale === "band") {
        const categories = axis.categories ?? [];
        const scale = createBandScale({
            domain: categories,
            range,
            paddingInner: axis.bandPadding ?? BAND_PADDING,
            paddingOuter: axis.bandPaddingOuter ?? BAND_PADDING_OUTER,
            align: axis.bandAlign ?? 0.5,
            ...(zoomed ? { shown: domain } : {}),
        });
        // the categories whose band's middle is in the range (a zoom leaves the others out)
        const low = Math.min(range[0], range[1]) - 1e-6;
        const high = Math.max(range[0], range[1]) + 1e-6;
        const ticks: Tick[] = [];
        categories.forEach((_, index) => {
            const position = scale.position(index) + scale.bandwidth / 2;
            if (position >= low && position <= high) {
                ticks.push({ value: index, position });
            }
        });
        return Object.freeze({
            axisId: axis.id,
            dimension: axis.dimension,
            scale,
            domain: scale.shown,
            zoomed,
            ticks: Object.freeze(ticks),
        });
    }
    if (axis.scale === "log") {
        // a log axis: its domain kept positive (a zero or negative end is moved to a decade
        // below the other), ticks at powers of ten
        const [d0, d1] = domain;
        const safe: Range =
            d0 > 0 && d1 > 0
                ? domain
                : [d0 > 0 ? d0 : Math.max(d1, 1) / 1000, d1 > 0 ? d1 : 1];
        let scale = createLogScale({ domain: safe, range });
        if (axis.nice && !zoomed) scale = scale.nice();
        const ticks: Tick[] = scale
            .ticks(count)
            .map((value) => ({ value, position: scale.map(value) }));
        return Object.freeze({
            axisId: axis.id,
            dimension: axis.dimension,
            scale,
            domain: scale.domain,
            zoomed,
            ticks: Object.freeze(ticks),
        });
    }
    if (axis.scale === "time") {
        let scale = createTimeScale({
            domain,
            range,
            timeZone: resolveTimeZone(axis.timeZone ?? timeZone),
            weekStart: axis.weekStart ?? weekStart,
        });
        if (axis.nice && !zoomed) scale = scale.nice(count);
        const { values, interval } = timeTicks(
            scale.domain[0],
            scale.domain[1],
            count,
            scale.timeZone,
            scale.weekStart,
        );
        return Object.freeze({
            axisId: axis.id,
            dimension: axis.dimension,
            scale,
            domain: scale.domain,
            zoomed,
            interval,
            ...(axis.barInterval ? { barInterval: axis.barInterval } : {}),
            ticks: Object.freeze(
                values.map((value) => ({ value, position: scale.map(value) })),
            ),
        });
    }
    if (aligned) {
        // on the other axis' gridlines: its ticks' places, this axis' round values
        const scale = createLinearScale({ domain: aligned.domain, range });
        return Object.freeze({
            axisId: axis.id,
            dimension: axis.dimension,
            scale,
            domain: scale.domain,
            zoomed,
            ticks: Object.freeze(
                aligned.values.map((value) => ({
                    value,
                    position: scale.map(value),
                })),
            ),
        });
    }
    let scale = createLinearScale({ domain, range });
    if (axis.nice && !zoomed) scale = scale.nice(count);
    const values = linearTicks(scale.domain[0], scale.domain[1], count);
    return Object.freeze({
        axisId: axis.id,
        dimension: axis.dimension,
        scale,
        domain: scale.domain,
        zoomed,
        ticks: Object.freeze(
            values.map((value) => ({ value, position: scale.map(value) })),
        ),
    });
}

/**
 * Whether an axis runs against the plot's own directions (x along the reading direction, y
 * bottom-up): a band y axis does unless reversed (its categories read top-down), any other axis
 * only when reversed.
 */
function runsBackwards(axis: AxisDescriptor): boolean {
    return (
        (axis.dimension === "y" && axis.scale === "band") !== !!axis.reversed
    );
}

/**
 * The bands of bars on a time axis (Issue #66): the calendar interval each index' value is in,
 * `[floor(x), ceil(x))` on the axis' zone, less the axis' padding shared on both sides. The
 * series of a group are aligned by index, as a stack's: an index' band is its first series' with
 * a value there.
 */
function timeBands(
    along: readonly ArrayLike<number>[],
    interval: BarInterval,
    timeZone: string,
    weekStart: WeekStart,
    padding: number,
): BandLayout {
    let count = 0;
    for (const values of along) count = Math.max(count, values.length);
    const starts = new Float64Array(count).fill(Number.NaN);
    const widths = new Float64Array(count).fill(Number.NaN);
    const zone = resolveTimeZone(timeZone);
    for (let index = 0; index < count; index++) {
        for (const values of along) {
            const at = values[index] as number;
            if (index >= values.length || !Number.isFinite(at)) continue;
            const [start, end] = timeBarSpan(at, interval, zone, weekStart);
            const length = end - start;
            starts[index] = start + (length * padding) / 2;
            widths[index] = length * (1 - padding);
            break;
        }
    }
    return {
        position: (index) => starts[index] as number,
        bandwidth: (index) => widths[index] as number,
    };
}

/** A rectangle of the bars' space, in pixels. */
function barInPixels(bar: BarRect, transform: ViewTransform): BarRect {
    const x0 = transform.x.map(bar.x);
    const x1 = transform.x.map(bar.x + bar.width);
    const y0 = transform.y.map(bar.y);
    const y1 = transform.y.map(bar.y + bar.height);
    return {
        seriesId: bar.seriesId,
        index: bar.index,
        value: bar.value,
        ...(bar.base !== undefined ? { base: bar.base } : {}),
        x: Math.min(x0, x1),
        y: Math.min(y0, y1),
        width: Math.abs(x1 - x0),
        height: Math.abs(y1 - y0),
        anchorX: transform.x.map(bar.anchorX),
        anchorY: transform.y.map(bar.anchorY),
    };
}

/** A stacked series' edges as columns to draw and downsample: its end, and its start. */
interface StackedSource {
    readonly stored: StoredSeries;
    readonly upper: SeriesData;
    readonly lower: SeriesData;
}

/** By layer (a new one whenever its stack is made again). */
const stackedSources = new WeakMap<StackedColumn, StackedSource>();

function stackedSourceOf(
    stack: StackedColumn,
    stored: StoredSeries,
): StackedSource {
    let source = stackedSources.get(stack);
    if (!source || source.stored !== stored) {
        source = {
            stored,
            upper: { x: stored.x, y: stack.y1 },
            lower: { x: stored.x, y: stack.y0 },
        };
        stackedSources.set(stack, source);
    }
    return source;
}

/**
 * A ranged series' lower edge as columns to draw and downsample: its x and its `base` (a
 * horizontal one's swapped series: its y and its `base`). By stored series (one per snapshot,
 * made with no copy), with a lineage of its own per stored lineage, so the block index of a long
 * series grows with it (`minMaxIndexOf`) and is never made again on a frame or an append.
 */
const lowerSources = new WeakMap<StoredSeries, StoredSeries>();
const lowerLineages = new WeakMap<object, object>();

function lowerSourceOf(stored: StoredSeries, base: Float64Array): SeriesData {
    let source = lowerSources.get(stored);
    if (!source) {
        let lineage = lowerLineages.get(stored.lineage);
        if (!lineage) {
            lineage = {};
            lowerLineages.set(stored.lineage, lineage);
        }
        source = { ...stored, y: base, lineage };
        lowerSources.set(stored, source);
    }
    return source;
}

/** The geometry of one series. */
function buildSeries(
    descriptor: SeriesDescriptor,
    /** its place among the document's series, from 1 */
    index: number,
    stored: StoredSeries | undefined,
    xAxis: AxisView,
    yAxis: AxisView,
    plot: PlotRect,
    bars: BarLayout,
    /** the series' layer, when it is in a stack */
    stack: StackedColumn | undefined,
    /**
     * where its marks start on the value axis: a ranged area's lower edge per data index
     * (`fields.base`); a rule's base, per index or one value for all
     */
    baseColumn: Float64Array | number | undefined,
    /**
     * which way its marks stand (a bar's, a rule's; a line or an area its own; a scatter:
     * vertical)
     */
    orientation: BarOrientation,
    /** a sized scatter's sizes (`fields.size`), the chart's size scale top and its radius bounds */
    size: SizeScale | undefined,
    /** runs a lazy part (projection, downsampling) when it is first read, counting its time */
    timed: <T>(work: () => T) => T,
    /** the series' buffers, counted as a layout run when new */
    buffersOf: (made: () => MarkBuffers) => MarkBuffers,
): SeriesView {
    const curve: Curve = descriptor.curve ?? "linear";
    const connectGaps = descriptor.connectGaps ?? false;
    // bars on a time axis are placed by their values (Issue #66)
    const barInterval =
        descriptor.kind === "bar"
            ? (orientation === "horizontal" ? yAxis : xAxis).barInterval
            : undefined;
    const base = {
        seriesId: descriptor.id,
        index,
        kind: descriptor.kind,
        xAxisId: descriptor.xAxisId,
        yAxisId: descriptor.yAxisId,
        curve,
        connectGaps,
        orientation,
        ...(barInterval ? { barInterval } : {}),
        ...(stack ? { stack } : {}),
    };
    // no points of its own: a bar series' rectangles, placed in its axes' space once and mapped
    // to pixels when read, or nothing
    const flat = () => {
        const transform: ViewTransform = scaleTransform(
            xAxis.scale,
            yAxis.scale,
        );
        let pixels: readonly BarRect[] | undefined;
        const view = {
            ...base,
            points: EMPTY_POINTS,
            length: 0,
            start: 0,
            downsampled: false,
            path: "",
            line: "",
            baseLine: "",
            base: EMPTY_POINTS,
            baseLength: 0,
            transform,
        };
        Object.defineProperty(view, "bars", {
            enumerable: true,
            get: () => {
                pixels ??=
                    bars.rects.length > 0
                        ? Object.freeze(
                              timed(() =>
                                  bars.rects.map((bar) =>
                                      barInPixels(bar, transform),
                                  ),
                              ),
                          )
                        : EMPTY_BARS;
                return pixels;
            },
        });
        Object.defineProperty(view, "buffers", {
            enumerable: true,
            get: () => {
                bars.buffers ??= buffersOf(() =>
                    timed(() => barBuffers(bars.rects)),
                );
                return bars.buffers;
            },
        });
        setBarSource(view, { rects: bars.rects, transform });
        return Object.freeze(view) as SeriesView;
    };
    if (!stored || descriptor.kind === "bar") {
        return flat();
    }
    // a point on a band axis is in the middle of its band (its value is the category's index)
    const transform: ViewTransform = pointTransform(xAxis.scale, yAxis.scale);
    if (descriptor.kind === "rule") {
        return ruleView(
            base,
            stored,
            baseColumn ?? 0,
            transform,
            timed,
            buffersOf,
        );
    }
    if (descriptor.kind === "scatter") {
        return scatterView(base, stored, size, transform, timed, buffersOf);
    }
    // a horizontal line or area runs along y: its columns swapped, it is sampled along y as a
    // vertical one is along x, and its points projected back in place (a stack refuses it)
    const horizontal = orientation === "horizontal";
    const along = horizontal ? yAxis : xAxis;
    const valueAxis = horizontal ? xAxis : yAxis;
    const own = horizontal ? swappedSeriesOf(stored) : stored;
    const stacked =
        stack && !horizontal ? stackedSourceOf(stack, stored) : undefined;
    const source: SeriesData = stacked?.upper ?? own;
    const ranged =
        descriptor.kind === "area" &&
        !stacked &&
        baseColumn instanceof Float64Array;
    const lower =
        descriptor.kind === "area"
            ? (stacked?.lower ??
              (ranged ? lowerSourceOf(own, baseColumn) : undefined))
            : undefined;
    // (a horizontal area's buffers are its edge in data space: WebGL has no program for it)
    const buffers = buffersOf(() =>
        seriesBuffers(
            descriptor.id,
            descriptor.kind,
            horizontal ? stored : source,
            {
                curve,
                connectGaps,
                ...(lower && !horizontal ? { base: lower.y } : {}),
            },
        ),
    );
    // sampled columns to pixels: a horizontal series' are swapped back
    const project = (x: Float64Array, y: Float64Array, length: number) =>
        horizontal
            ? projectPoints(y, x, length, transform.x, transform.y)
            : projectPoints(x, y, length, transform.x, transform.y);
    // downsampled and projected on first read: a renderer that draws the data itself (WebGL,
    // zoomed by uniforms) never pays for it, and neither does a frame nobody draws lines in
    let geometry:
        | {
              points: Float32Array;
              length: number;
              start: number;
              downsampled: boolean;
              path: string;
              line: string;
              baseLine: string;
              base: Float32Array;
              baseLength: number;
          }
        | undefined;
    const build = () => {
        const [from, to] = along.domain;
        // a band axis' domain is in band places: the point of value `i` is inside place `i`
        const lead = along.scale.kind === "band" ? 1 : 0;
        const sampling = {
            from: Math.min(from, to) - lead,
            to: Math.max(from, to),
            buckets: Math.max(
                1,
                Math.round(horizontal ? plot.height : plot.width),
            ),
            // the segment entering the plot from a point outside it: one point past each edge,
            // two for a smooth curve, and never a gap the line runs over
            margin: edgeMargin(curve),
            connectGaps,
        };
        const sampled = downsampleMinMax(
            source,
            sampling,
            minMaxIndexOf(source),
        );
        const points = project(sampled.x, sampled.y, sampled.length);
        const downsampled = sampled.length < sampled.end - sampled.start;
        // a downsampled line has more points than pixels: its pieces are under a pixel wide, so
        // it is drawn straight whatever its curve
        const trace = {
            curve: downsampled ? ("linear" as const) : curve,
            connectGaps,
            ...(horizontal ? { along: "y" as const } : {}),
        };
        let edge: Float32Array = EMPTY_POINTS;
        let edgeLength = 0;
        let baseLine = "";
        let path: string | undefined;
        if (descriptor.kind === "area") {
            let areaBase: AreaBase;
            if (lower) {
                // the lower edge: the same points when every point is drawn, else its own
                // sample of the same range (the same runs, gap for gap)
                const below = downsampled
                    ? downsampleMinMax(lower, sampling, minMaxIndexOf(lower))
                    : {
                          x: sampled.x,
                          y: lower.y.subarray(sampled.start, sampled.end),
                          length: sampled.length,
                      };
                edge = project(below.x, below.y, below.length);
                edgeLength = below.length;
                // a point with no base is a gap of the fill, which traceArea shares between
                // edges drawn point for point; the top edge keeps its own values
                baseLine = linePath(edge, edgeLength, trace);
                areaBase = { points: edge, length: edgeLength };
            } else {
                // the value axis' zero (clamped to its domain; a band axis: its start)
                const [d0, d1] = valueAxis.domain;
                const valueScale = valueAxis.scale;
                const zero =
                    valueScale.kind === "band"
                        ? horizontal
                            ? (valueScale.range[0] as number)
                            : plot.y + plot.height
                        : valueScale.map(
                              Math.min(
                                  Math.max(0, Math.min(d0, d1)),
                                  Math.max(d0, d1),
                              ),
                          );
                if (horizontal) {
                    // a horizontal area's base: a point at the zero across from each of its
                    // points, so every painter closes it along y (no flat base line of its own)
                    edgeLength = sampled.length;
                    edge = new Float32Array(edgeLength * 2);
                    for (let i = 0; i < edgeLength; i++) {
                        edge[i * 2] = zero;
                        edge[i * 2 + 1] = points[i * 2 + 1] as number;
                    }
                    areaBase = { points: edge, length: edgeLength };
                } else {
                    areaBase = zero;
                }
            }
            path = areaPath(points, sampled.length, areaBase, trace);
        }
        const line = linePath(points, sampled.length, trace);
        return {
            points,
            length: sampled.length,
            start: sampled.start,
            downsampled,
            path: path ?? line,
            line,
            baseLine,
            base: edge,
            baseLength: edgeLength,
        };
    };
    const compute = () => {
        geometry ??= timed(build);
        return geometry;
    };
    const view = { ...base, bars: EMPTY_BARS, buffers, transform };
    for (const key of [
        "points",
        "length",
        "start",
        "downsampled",
        "path",
        "line",
        "baseLine",
        "base",
        "baseLength",
    ] as const) {
        Object.defineProperty(view, key, {
            enumerable: true,
            get: () => compute()[key],
        });
    }
    return Object.freeze(view) as SeriesView;
}

/**
 * A rule series' view (Issue #58): `points` its value ends and `base` its base ends in pixels
 * (one per data point, `NaN` where it draws no segment), `path` the segments, projected on first
 * read; its buffers are the segments in data space (`ruleBuffers`), made on first read, once per
 * stored series.
 */
function ruleView(
    own: Omit<
        SeriesView,
        | "points"
        | "length"
        | "start"
        | "downsampled"
        | "path"
        | "line"
        | "baseLine"
        | "base"
        | "baseLength"
        | "bars"
        | "buffers"
        | "transform"
    >,
    stored: StoredSeries,
    baseColumn: Float64Array | number,
    transform: ViewTransform,
    timed: <T>(work: () => T) => T,
    buffersOf: (made: () => MarkBuffers) => MarkBuffers,
): SeriesView {
    const horizontal = own.orientation === "horizontal";
    // made on first read: a painter that draws from the projected ends (SVG, canvas) never pays
    // for a series' segments in data space, nor does an append nobody draws them for
    let buffers: MarkBuffers | undefined;
    let ends: { points: Float32Array; base: Float32Array } | undefined;
    let path: string | undefined;
    const project = () => {
        ends ??= timed(() =>
            projectRules(
                stored,
                baseColumn,
                horizontal,
                transform.x,
                transform.y,
            ),
        );
        return ends;
    };
    const view = {
        ...own,
        length: stored.length,
        start: 0,
        downsampled: false,
        line: "",
        baseLine: "",
        baseLength: stored.length,
        bars: EMPTY_BARS,
        transform,
    };
    Object.defineProperty(view, "buffers", {
        enumerable: true,
        get: () => {
            buffers ??= buffersOf(() =>
                ruleBuffers(own.seriesId, stored, horizontal, baseColumn),
            );
            return buffers;
        },
    });
    Object.defineProperty(view, "points", {
        enumerable: true,
        get: () => project().points,
    });
    Object.defineProperty(view, "base", {
        enumerable: true,
        get: () => project().base,
    });
    Object.defineProperty(view, "path", {
        enumerable: true,
        get: () => {
            path ??= timed(() => {
                const { points, base } = project();
                const data = createPathData();
                traceRules(
                    data,
                    points,
                    base,
                    stored.length,
                    0,
                    own.orientation,
                );
                return data.toString();
            });
            return path;
        },
    });
    return Object.freeze(view) as SeriesView;
}

/**
 * A scatter series' view: its points projected on first read (a renderer that previews a zoom by
 * transforming its last frame, and the hover, which queries the data through the scales, never
 * pay for it). A sized one (Issue #59) has its radii, read on first use too, as its circle run's
 * `r` column; its buffers are made with them, once per stored series and size scale.
 */
function scatterView(
    own: Omit<
        SeriesView,
        | "points"
        | "length"
        | "start"
        | "downsampled"
        | "path"
        | "line"
        | "baseLine"
        | "base"
        | "baseLength"
        | "bars"
        | "buffers"
        | "transform"
    >,
    stored: StoredSeries,
    size: SizeScale | undefined,
    transform: ViewTransform,
    timed: <T>(work: () => T) => T,
    buffersOf: (made: () => MarkBuffers) => MarkBuffers,
): SeriesView {
    let points: Float32Array | undefined;
    const view = {
        ...own,
        length: stored.length,
        start: 0,
        downsampled: false,
        path: "",
        line: "",
        baseLine: "",
        base: EMPTY_POINTS,
        baseLength: 0,
        bars: EMPTY_BARS,
        transform,
        // a sized scatter's buffers wait for its radii (below)
        ...(size
            ? { sizeRange: size.range }
            : {
                  buffers: buffersOf(() =>
                      seriesBuffers(own.seriesId, "scatter", stored),
                  ),
              }),
    };
    Object.defineProperty(view, "points", {
        enumerable: true,
        get: () => {
            // the series' buffers through its transform (Epic G)
            points ??= timed(() =>
                projectPoints(
                    stored.x,
                    stored.y,
                    stored.length,
                    transform.x,
                    transform.y,
                ),
            );
            return points;
        },
    });
    if (!size) return Object.freeze(view) as SeriesView;
    let radii: Float32Array | undefined;
    const radiiOf = () => {
        radii ??= timed(() =>
            seriesRadii(stored, size.column, size.max, size.range),
        );
        return radii;
    };
    let buffers: MarkBuffers | undefined;
    Object.defineProperty(view, "radii", {
        enumerable: true,
        get: radiiOf,
    });
    Object.defineProperty(view, "buffers", {
        enumerable: true,
        get: () => {
            buffers ??= buffersOf(() =>
                seriesBuffers(own.seriesId, "scatter", stored, {
                    radii: {
                        column: radiiOf(),
                        key: `${size.max}\u0000${size.range[0]}\u0000${size.range[1]}`,
                    },
                }),
            );
            return buffers;
        },
    });
    return Object.freeze(view) as SeriesView;
}

/** A memoised view computer over a model and a data store. */
export function createViewComputer(
    model: ChartModel,
    data: ChartData,
    now: () => number,
    extentOf: (axisId: string, state: ChartState) => Range | undefined,
    /** the family's layout, when the chart has one: its marks join the view */
    chartLayout?: ChartLayout,
) {
    let last:
        | {
              state: ChartState;
              revision: number;
              layout: ViewLayout;
              layoutRevision: number;
              view: ChartView;
          }
        | undefined;
    let axisCache = new Map<string, AxisEntry>();
    let seriesCache = new Map<string, SeriesEntry>();
    let barCache:
        | { key: readonly unknown[]; bars: Map<string, BarLayout> }
        | undefined;
    let stats: ViewStats = {
        computeMs: 0,
        recomputedSeries: 0,
        computations: 0,
        layoutRuns: 0,
    };
    let layoutRuns = 0;
    const seenBuffers = new WeakSet<MarkBuffers>();
    const buffersOf = (made: () => MarkBuffers) => {
        const buffers = made();
        if (!seenBuffers.has(buffers)) {
            seenBuffers.add(buffers);
            layoutRuns += 1;
        }
        return buffers;
    };
    /** the drawn annotations, kept while their axes, plot and points hold */
    let annotationCache:
        | { key: readonly unknown[]; views: readonly AnnotationView[] }
        | undefined;
    /** a buffer layout's view, kept while its layout key holds (a viewport step reuses it) */
    let bufferCache: { key: readonly unknown[]; view: BufferView } | undefined;
    /** the lazy parts' time, added to the view that made them (read with the stats) */
    let lazyMs = 0;
    const timed = <T>(work: () => T): T => {
        const started = now();
        try {
            return work();
        } finally {
            lazyMs += now() - started;
        }
    };

    function compute(layout: ViewLayout): ChartView {
        const state = model.get("chart-state");
        const revision = data.revision();
        const layoutRevision = chartLayout?.revision?.() ?? 0;
        if (
            last &&
            last.state === state &&
            last.revision === revision &&
            last.layoutRevision === layoutRevision &&
            last.layout.width === layout.width &&
            last.layout.height === layout.height &&
            last.layout.direction === layout.direction &&
            last.layout.insets === layout.insets
        ) {
            return last.view;
        }
        const started = now();
        const chart = state;
        const { insets, direction } = layout;
        const plot: PlotRect = Object.freeze({
            x: direction === "rtl" ? insets.end : insets.start,
            y: insets.top,
            width: Math.max(0, layout.width - insets.start - insets.end),
            height: Math.max(0, layout.height - insets.top - insets.bottom),
        });
        const xRange = inlineRange(plot.x, plot.x + plot.width, direction);
        const yRange: Range = [plot.y + plot.height, plot.y];

        const timeZone = chart.timeZone ?? LOCAL_TIME_ZONE;
        const weekStart = chart.weekStart ?? 1;
        const nextAxes = new Map<string, AxisEntry>();
        /** the axes' domains when not zoomed (a log axis' bars start at its lowest value) */
        const fullDomains = new Map<string, Range>();
        const axisBy: Record<string, AxisView> = {};
        /** the axes being built: an `alignTicks` loop (refused by validation) aligns nothing */
        const building = new Set<string>();
        const axisViewOf = (axis: AxisDescriptor): AxisView => {
            const built = axisBy[axis.id];
            if (built) return built;
            building.add(axis.id);
            const zoomedDomain = chart.viewport[axis.id];
            const domain =
                zoomedDomain ??
                (axis.scale === "band"
                    ? FALLBACK_DOMAIN
                    : widenDomain(extentOf(axis.id, chart), axis.scale));
            if (axis.scale !== "band" && zoomedDomain === undefined) {
                fullDomains.set(axis.id, domain);
            }
            const along = axis.dimension === "x" ? xRange : yRange;
            const range: Range = runsBackwards(axis)
                ? [along[1], along[0]]
                : along;
            // an unzoomed axis aligned on another: that axis is built first (Issue #66)
            const target =
                axis.alignTicks !== undefined &&
                zoomedDomain === undefined &&
                axis.scale === "linear" &&
                !building.has(axis.alignTicks)
                    ? chart.axes.find(
                          (entry) =>
                              entry.id === axis.alignTicks &&
                              entry.dimension === axis.dimension &&
                              entry.scale === "linear",
                      )
                    : undefined;
            const targetView = target ? axisViewOf(target) : undefined;
            const key = [
                axis,
                domain[0],
                domain[1],
                range[0],
                range[1],
                zoomedDomain !== undefined,
                timeZone,
                weekStart,
                targetView,
            ];
            const previous = axisCache.get(axis.id);
            const entry =
                previous && sameKey(previous.key, key)
                    ? previous
                    : {
                          key,
                          view: buildAxis(
                              axis,
                              domain,
                              zoomedDomain !== undefined,
                              range,
                              axis.dimension === "x" ? plot.width : plot.height,
                              timeZone,
                              weekStart,
                              targetView &&
                                  alignedTicks(
                                      targetView.ticks.map(
                                          (tick) => tick.position,
                                      ),
                                      range,
                                      domain,
                                  ),
                          ),
                      };
            building.delete(axis.id);
            nextAxes.set(axis.id, entry);
            axisBy[axis.id] = entry.view;
            return entry.view;
        };
        for (const axis of chart.axes) axisViewOf(axis);
        axisCache = nextAxes;

        const visible = model.get("visible-series");
        const stacks = seriesStacks(chart, data, true).bySeries;
        const barSeries = visible.filter((entry) => entry.kind === "bar");
        // a log axis has no zero: its bars start at the lowest value of its whole domain
        const logBase = (axisId: string) =>
            fullDomains.get(axisId)?.[0] ??
            widenDomain(extentOf(axisId, chart), "log")[0];
        const barKey = [
            chart.axes,
            timeZone,
            weekStart,
            ...barSeries.flatMap((entry) => [entry, data.revision(entry.id)]),
            ...chart.axes
                .filter((axis) => axis.scale === "log")
                .map((axis) => logBase(axis.id)),
        ];
        if (!barCache || !sameKey(barCache.key, barKey)) {
            const bars = new Map<string, BarLayout>();
            const byAxes = new Map<string, SeriesDescriptor[]>();
            for (const entry of barSeries) {
                const group = `${entry.xAxisId}\u0000${entry.yAxisId}`;
                byAxes.set(group, [...(byAxes.get(group) ?? []), entry]);
            }
            const axisOf = (id: string) =>
                chart.axes.find((entry) => entry.id === id);
            for (const group of byAxes.values()) {
                const first = group[0] as SeriesDescriptor;
                const orientation = barOrientation(first, chart.axes);
                const horizontal = orientation === "horizontal";
                const band = axisOf(horizontal ? first.yAxisId : first.xAxisId);
                const value = axisOf(
                    horizontal ? first.xAxisId : first.yAxisId,
                );
                // bars need a band axis (or a time axis with a bar interval) and a value axis
                const interval =
                    band?.scale === "time" ? band.barInterval : undefined;
                if (
                    (band?.scale !== "band" && interval === undefined) ||
                    !band ||
                    !value ||
                    value.scale === "band"
                )
                    continue;
                const padding = bandPaddingOf(band);
                const rects = barRects({
                    band:
                        interval === undefined
                            ? {
                                  bandwidth: 1 - padding,
                                  position: (index) => index,
                                  domain: band.categories ?? [],
                              }
                            : timeBands(
                                  group.map((entry) => {
                                      const stored = data.get(entry.id);
                                      return (
                                          (horizontal
                                              ? stored?.y
                                              : stored?.x) ?? []
                                      );
                                  }),
                                  interval,
                                  band.timeZone ?? timeZone,
                                  band.weekStart ?? weekStart,
                                  padding,
                              ),
                    value: value.scale === "log" ? POSITIVE : AS_IS,
                    mode: "grouped",
                    orientation,
                    series: group.map((entry) => {
                        const stored = data.get(entry.id);
                        const name = stackNameOf(entry, chart.axes);
                        const from = baseColumnOf(entry, stored, chart.axes);
                        return {
                            seriesId: entry.id,
                            values: (horizontal ? stored?.x : stored?.y) ?? [],
                            ...(name !== undefined ? { stack: name } : {}),
                            ...(from ? { base: from } : {}),
                        };
                    }),
                    ...(band.barGap !== undefined
                        ? { groupPadding: band.barGap }
                        : {}),
                    ...(value.stackOffset ? { offset: value.stackOffset } : {}),
                    ...(value.stackOrder ? { order: value.stackOrder } : {}),
                    ...(value.scale === "log"
                        ? { base: logBase(value.id) }
                        : {}),
                });
                for (const entry of group) {
                    bars.set(entry.id, {
                        orientation,
                        rects: Object.freeze(
                            rects.filter((rect) => rect.seriesId === entry.id),
                        ),
                    });
                }
            }
            barCache = { key: barKey, bars };
        }

        /**
         * Where a rule with no `fields.base` starts: its value axis' zero (a log axis: the lowest
         * value of its whole domain, as its bars; a band axis: the first band's outer edge).
         */
        const ruleZero = (descriptor: SeriesDescriptor): number => {
            const valueId =
                barOrientation(descriptor, chart.axes) === "horizontal"
                    ? descriptor.xAxisId
                    : descriptor.yAxisId;
            const scale = chart.axes.find((axis) => axis.id === valueId)?.scale;
            return scale === "log"
                ? logBase(valueId)
                : scale === "band"
                  ? -0.5
                  : 0;
        };

        // the size scale every sized scatter shares, hidden ones counted (Issue #59)
        const sizeMax = chart.series.some((entry) => entry.kind === "scatter")
            ? sizeMaxOf(chart, data)
            : 0;

        let recomputed = 0;
        const nextSeries = new Map<string, SeriesEntry>();
        const series: SeriesView[] = [];
        for (const descriptor of visible) {
            if (!SERIES_VIEW_KINDS.has(descriptor.kind)) continue;
            const xAxis = axisBy[descriptor.xAxisId];
            const yAxis = axisBy[descriptor.yAxisId];
            if (!xAxis || !yAxis) continue;
            const bars = barCache.bars.get(descriptor.id) ?? NO_BARS;
            const stack = stacks.get(descriptor.id);
            const index = chart.series.indexOf(descriptor) + 1;
            const sizes = sizeColumnOf(descriptor, data.get(descriptor.id));
            const key = [
                descriptor,
                index,
                data.revision(descriptor.id),
                xAxis,
                yAxis,
                bars,
                stack,
                sizes ? sizeMax : 0,
            ];
            const previous = seriesCache.get(descriptor.id);
            let entry = previous;
            if (!previous || !sameKey(previous.key, key)) {
                const stored = data.get(descriptor.id);
                if (previous && untouched(previous, key, stored, xAxis)) {
                    entry = {
                        key,
                        view: previous.view,
                        stored: previous.stored,
                    };
                } else {
                    recomputed++;
                    entry = {
                        key,
                        stored,
                        view: buildSeries(
                            descriptor,
                            index,
                            stored,
                            xAxis,
                            yAxis,
                            plot,
                            bars,
                            stack,
                            descriptor.kind === "rule"
                                ? (baseColumnOf(
                                      descriptor,
                                      stored,
                                      chart.axes,
                                  ) ?? ruleZero(descriptor))
                                : descriptor.kind === "area"
                                  ? baseColumnOf(descriptor, stored, chart.axes)
                                  : undefined,
                            descriptor.kind === "bar"
                                ? bars.orientation
                                : seriesOrientation(descriptor, chart.axes),
                            sizes
                                ? {
                                      column: sizes,
                                      max: sizeMax,
                                      range:
                                          descriptor.sizeRange ??
                                          DEFAULT_SIZE_RANGE,
                                  }
                                : undefined,
                            timed,
                            buffersOf,
                        ),
                    };
                }
            }
            nextSeries.set(descriptor.id, entry as SeriesEntry);
            series.push((entry as SeriesEntry).view);
        }
        seriesCache = nextSeries;

        const previousView = last?.view;
        const sameSeries =
            previousView !== undefined &&
            previousView.series.length === series.length &&
            previousView.series.every(
                (entry, index) => entry === series[index],
            );
        const sameAxes =
            previousView !== undefined &&
            previousView.axes.length === chart.axes.length &&
            previousView.axes.every(
                (entry, index) => entry === axisBy[chart.axes[index]?.id ?? ""],
            );
        const finalPlot =
            previousView &&
            previousView.plot.x === plot.x &&
            previousView.plot.y === plot.y &&
            previousView.plot.width === plot.width &&
            previousView.plot.height === plot.height
                ? previousView.plot
                : plot;
        const finalAxisBy = sameAxes
            ? previousView.axisBy
            : Object.freeze(axisBy);
        let layoutView: BufferView | undefined;
        // an element not measured yet (or collapsed) has no marks to place: the layout runs
        // once, at the first size, not also at none (Epic H)
        if (chartLayout && layout.width > 0 && layout.height > 0) {
            const input: LayoutInput = {
                state,
                data,
                plot: finalPlot,
                direction,
                axisBy: finalAxisBy,
            };
            // the pipeline: a new layout only when what places the marks changed; a viewport
            // step is a new transform over the same buffers and index
            const key = [
                state.series,
                state.axes,
                revision,
                finalPlot.x,
                finalPlot.y,
                finalPlot.width,
                finalPlot.height,
                layoutRevision,
                direction,
                ...(chartLayout.layoutKey?.(input) ?? []),
            ];
            const transform =
                chartLayout.transform?.(input) ?? identityTransform();
            if (!bufferCache || !sameKey(bufferCache.key, key)) {
                layoutRuns += 1;
                bufferCache = {
                    key,
                    view: createBufferView(
                        { ...chartLayout.buffers(input), transform },
                        bufferCache?.view,
                    ),
                };
            } else if (!sameTransform(bufferCache.view.transform, transform)) {
                bufferCache = {
                    key,
                    view: bufferCache.view.withTransform(transform),
                };
            }
            layoutView = bufferCache.view;
        }
        const drawn = {
            width: layout.width,
            height: layout.height,
            plot: finalPlot,
            direction,
            axes: sameAxes
                ? previousView.axes
                : Object.freeze(
                      chart.axes.map((axis) => axisBy[axis.id] as AxisView),
                  ),
            axisBy: finalAxisBy,
            series: sameSeries ? previousView.series : Object.freeze(series),
            ...(layoutView ? { layout: layoutView } : {}),
        };
        // annotations from the axes' maps (Issue #64): a viewport step places them again, no
        // layout; a point note at a series' point follows its data and its stack
        const annotations = chart.annotations ?? NO_ANNOTATIONS;
        const pinned = annotations.some((entry) => "at" in entry);
        const annotationKey = [
            annotations,
            drawn.axisBy,
            drawn.plot,
            direction,
            pinned ? drawn.series : undefined,
            pinned ? revision : undefined,
        ];
        if (!annotationCache || !sameKey(annotationCache.key, annotationKey)) {
            annotationCache = {
                key: annotationKey,
                views:
                    annotations.length === 0
                        ? NO_ANNOTATION_VIEWS
                        : Object.freeze(
                              annotationViews(
                                  annotations,
                                  drawn.plot,
                                  direction,
                                  drawn.axisBy,
                                  (ref) => {
                                      const series = drawn.series.find(
                                          (entry) =>
                                              entry.seriesId === ref.seriesId,
                                      );
                                      const stored = data.get(ref.seriesId);
                                      if (
                                          !series ||
                                          !stored ||
                                          ref.index >= stored.length
                                      ) {
                                          return undefined;
                                      }
                                      const pixels = pointPixels(
                                          drawn as unknown as ChartView,
                                          { ...series, id: series.seriesId },
                                          stored,
                                          ref.index,
                                      );
                                      return (
                                          pixels && {
                                              x: pixels.px,
                                              y: pixels.py,
                                          }
                                      );
                                  },
                              ),
                          ),
            };
        }
        const view: ChartView = Object.freeze({
            ...drawn,
            annotations: annotationCache.views,
        });
        last = { state, revision, layout, layoutRevision, view };
        lazyMs = 0;
        stats = {
            computeMs: now() - started,
            recomputedSeries: recomputed,
            computations: stats.computations + 1,
            layoutRuns,
        };
        return view;
    }

    return {
        compute,
        /** the last view's cost, its lazy parts read so far included */
        stats: (): ViewStats => ({
            ...stats,
            computeMs: stats.computeMs + lazyMs,
            layoutRuns,
        }),
    };
}
