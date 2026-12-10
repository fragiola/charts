// A sized scatter's radii (Issue #59), one per stored point, in CSS pixels: what its circle run's
// `r` column and `SeriesView.radii` hold. Kept by the stored series' lineage while the scale
// holds, so a series that grows (or drops its head) computes only its new points and its last
// one (which `update` may have changed).
import type { StoredSeries } from "../data/create-chart-data.ts";
import { sizeRadius } from "../scale/size-radius.ts";

interface Kept {
    max: number;
    low: number;
    high: number;
    /** the stream place of `radii[0]`, and the place after the last computed */
    base: number;
    end: number;
    radii: Float32Array;
    stored: StoredSeries;
    view: Float32Array;
}

const kept = new WeakMap<object, Kept>();

/**
 * The radius of each point of a stored series from its `sizes` column, on the size scale over
 * `[0, max]` mapped to `range` (`sizeRadius`): 0 where it draws no point. The same array while
 * the series and the scale are the same.
 */
export function seriesRadii(
    stored: StoredSeries,
    sizes: Float64Array,
    max: number,
    range: readonly [number, number],
): Float32Array {
    const [low, high] = range;
    const { first, length } = stored;
    let entry = kept.get(stored.lineage);
    if (
        entry?.stored === stored &&
        entry.max === max &&
        entry.low === low &&
        entry.high === high
    ) {
        return entry.view;
    }
    const to = first + length;
    let from = first;
    if (
        entry &&
        entry.max === max &&
        entry.low === low &&
        entry.high === high &&
        first >= entry.base &&
        first <= entry.end
    ) {
        // the points kept, but the last one counted (`update` may have changed it)
        from = Math.max(first, entry.end - 1);
        if (to - entry.base > entry.radii.length) {
            const radii = new Float32Array(Math.max(64, length * 2));
            radii.set(
                entry.radii.subarray(first - entry.base, from - entry.base),
            );
            entry.radii = radii;
            entry.base = first;
        }
    } else {
        entry = {
            max,
            low,
            high,
            base: first,
            end: first,
            radii: new Float32Array(length),
            stored,
            view: new Float32Array(0),
        };
        kept.set(stored.lineage, entry);
    }
    const { radii, base } = entry;
    for (let place = from; place < to; place++) {
        radii[place - base] = sizeRadius(
            sizes[place - first] as number,
            max,
            range,
        );
    }
    entry.end = to;
    entry.stored = stored;
    entry.view = radii.subarray(first - base, to - base);
    return entry.view;
}
