import type { Range } from "../scale/range.ts";
import type { StoredSeries } from "./create-chart-data.ts";
import { createExtentWindow, type ExtentWindow } from "./extent-window.ts";
import { streamWork } from "./stream-work.ts";

/**
 * By a stored series' lineage and column (and which of its values count): the extremes of a
 * column the store keeps no extent of (a log axis' values above zero, a range's `base`, a
 * bubble's `size`), over every point but the last (which `update` may change), in a window that
 * slides with the series: a series that grows reads only its new points, and one that drops its
 * head lets its first points go without reading the others again.
 */
interface Counted {
    /** the place in the stream of the first point counted, and of the one after the last */
    first: number;
    end: number;
    readonly window: ExtentWindow;
}
const counts = new WeakMap<object, Map<string, Counted>>();

/**
 * Which values of a column count: the finite ones, those above zero (a log axis' extent), or
 * the finite ones as their magnitude (`|value|`: a size scale's).
 */
export type ExtentMode = "finite" | "positive" | "magnitude";

/**
 * The extent of a stored series' column (`"x"`, `"y"`, or the name of one of its fields) over its
 * points with a value (a gap in `y` is left out, and so is a value that is not finite), the
 * values counted as `mode` says.
 */
export function columnExtent(
    stored: StoredSeries,
    column: string,
    mode: ExtentMode,
): Range | undefined {
    const values =
        column === "x" || column === "y"
            ? stored[column]
            : stored.fields?.[column];
    if (!values) return undefined;
    let known = counts.get(stored.lineage);
    if (!known) {
        known = new Map();
        counts.set(stored.lineage, known);
    }
    const key = `${column}\u0000${mode}`;
    const first = stored.first;
    // the points that no longer change: all but the last
    const end = first + Math.max(0, stored.length - 1);
    let counted = known.get(key);
    // an earlier snapshot than the one counted: counted again
    if (!counted || first < counted.first || end < counted.end) {
        counted = { first, end: first, window: createExtentWindow() };
        known.set(key, counted);
    }
    const valueAt = (i: number) => {
        const value = values[i] as number;
        if (Number.isNaN(stored.y[i] as number)) return undefined;
        if (mode === "positive") return value > 0 ? value : undefined;
        if (!Number.isFinite(value)) return undefined;
        return mode === "magnitude" ? Math.abs(value) : value;
    };
    const from = Math.max(counted.end, first);
    for (let place = from; place < end; place++) {
        const value = valueAt(place - first);
        if (value !== undefined) counted.window.push(place, value);
    }
    streamWork.read += (end - from + 1) * 2;
    counted.end = end;
    counted.first = first;
    counted.window.dropBefore(first);
    let low = counted.window.low();
    let high = counted.window.high();
    // the last point is counted for this answer only
    const last = stored.length > 0 ? valueAt(stored.length - 1) : undefined;
    if (last !== undefined) {
        low = Math.min(low, last);
        high = Math.max(high, last);
    }
    return low <= high ? [low, high] : undefined;
}
