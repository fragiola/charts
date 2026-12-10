import type { BarOrientation } from "../model/bar-orientation.ts";
import {
    type StackedColumn,
    type StackOffset,
    type StackOrder,
    stackSeries,
} from "../stack/stack-series.ts";
import type { PixelMap } from "./project-points.ts";

/** One bar: a category's value of one series, as a rectangle (in pixels when drawn). */
export interface BarRect {
    readonly seriesId: string;
    /** the category's index */
    readonly index: number;
    readonly value: number;
    /**
     * where a floating bar starts on its value axis (its series' `fields.base`); absent: the bar
     * starts at zero, or at its layer below in a stack
     */
    readonly base?: number;
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
    /** the bar's anchor (focus, tooltip): the middle of its end, where its value is */
    readonly anchorX: number;
    readonly anchorY: number;
}

export interface BarSeries {
    readonly seriesId: string;
    /** one value per category of the band scale; `NaN` draws no bar */
    readonly values: ArrayLike<number>;
    /** the stack it piles in, with the series of the same name; absent: `mode` decides */
    readonly stack?: string;
    /**
     * where each bar starts, per category (a floating bar: from `base` to its value; `NaN` draws
     * no bar); ignored in a pile, whose layers place its bars
     */
    readonly base?: ArrayLike<number>;
}

/**
 * Where the bands are: a band scale, any layout of equal bands, or bands of their own widths (a
 * time axis' calendar intervals: `bandwidth` a function of the index).
 */
export interface BandLayout {
    /** a band's width, the same for all or by index; no bar is made where it is not finite */
    readonly bandwidth: number | ((index: number) => number);
    /** the start of the band at `index` (its lower coordinate); no bar where it is not finite */
    position(index: number): number;
    /** the categories, when it has them: no bar is made past the last */
    readonly domain?: readonly unknown[];
}

export interface BarRectsOptions {
    readonly band: BandLayout;
    /** the value axis: maps a value to its coordinate */
    readonly value: PixelMap;
    readonly series: readonly BarSeries[];
    /**
     * what the series that name no stack do: `grouped`, side by side in the band, or `stacked`,
     * all in one pile
     */
    readonly mode: "grouped" | "stacked";
    /** the share of a bar's slot left empty between bars side by side, 0–1 (default 0) */
    readonly groupPadding?: number;
    /** where the piles' layers start (default `"diverging"`) */
    readonly offset?: StackOffset;
    readonly order?: StackOrder;
    /** vertical (default): the bands along x; horizontal: along y, the values along x */
    readonly orientation?: BarOrientation;
    /** where a bar that is not in a pile starts (default 0; a log axis has no zero) */
    readonly base?: number;
}

/**
 * Bar rectangles. Each pile (the series of one stack) and each series outside a pile takes a
 * slot of the band, side by side; a pile's bars are its layers (`stackSeries`: positive values
 * up from zero and negative ones down by default, or shares of the total). A bar outside a pile
 * starts at zero, or at its series' `base` (a floating bar). A horizontal bar has its band along
 * y and its value along x.
 */
export function barRects(options: BarRectsOptions): BarRect[] {
    const { band, value, series, mode } = options;
    const horizontal = options.orientation === "horizontal";
    const base = options.base ?? 0;
    // a slot per pile and per series outside one, in the order they first appear
    const slots = new Map<string, number>();
    const slotOf: number[] = [];
    const piles = new Map<number, number[]>();
    series.forEach((entry, s) => {
        const name = entry.stack ?? (mode === "stacked" ? "" : undefined);
        const key =
            name === undefined ? `series\u0000${s}` : `stack\u0000${name}`;
        let slot = slots.get(key);
        if (slot === undefined) {
            slot = slots.size;
            slots.set(key, slot);
        }
        slotOf.push(slot);
        if (name !== undefined)
            piles.set(slot, [...(piles.get(slot) ?? []), s]);
    });
    const layers: (StackedColumn | undefined)[] = series.map(() => undefined);
    for (const members of piles.values()) {
        const stacked = stackSeries(
            members.map((s) => (series[s] as BarSeries).values),
            {
                ...(options.offset ? { offset: options.offset } : {}),
                ...(options.order ? { order: options.order } : {}),
            },
        );
        members.forEach((s, k) => {
            layers[s] = stacked[k];
        });
    }
    let count = 0;
    for (const entry of series) count = Math.max(count, entry.values.length);
    if (band.domain) count = Math.min(count, band.domain.length);
    const padding = Math.min(1, Math.max(0, options.groupPadding ?? 0));
    const { bandwidth } = band;
    const rects: BarRect[] = [];
    for (let c = 0; c < count; c++) {
        const start = band.position(c);
        const width = typeof bandwidth === "number" ? bandwidth : bandwidth(c);
        if (!Number.isFinite(start) || !Number.isFinite(width)) continue;
        const slot = width / Math.max(1, slots.size);
        const thickness = slot * (1 - padding);
        series.forEach((entry, s) => {
            const v = entry.values[c] as number;
            if (!Number.isFinite(v)) return;
            const layer = layers[s];
            const from = layer
                ? undefined
                : (entry.base?.[c] as number | undefined);
            const a = value.map(
                layer ? (layer.y0[c] as number) : (from ?? base),
            );
            const b = value.map(layer ? (layer.y1[c] as number) : v);
            if (!Number.isFinite(a) || !Number.isFinite(b)) return;
            const along =
                start + (slotOf[s] as number) * slot + (slot - thickness) / 2;
            const low = Math.min(a, b);
            const size = Math.abs(a - b);
            const own = {
                seriesId: entry.seriesId,
                index: c,
                value: v,
                ...(from !== undefined ? { base: from } : {}),
            };
            rects.push(
                horizontal
                    ? {
                          ...own,
                          x: low,
                          y: along,
                          width: size,
                          height: thickness,
                          anchorX: b,
                          anchorY: along + thickness / 2,
                      }
                    : {
                          ...own,
                          x: along,
                          y: low,
                          width: thickness,
                          height: size,
                          anchorX: along + thickness / 2,
                          anchorY: b,
                      },
            );
        });
    }
    return rects;
}
