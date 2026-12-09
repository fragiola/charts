/** The first index whose x is ≥ `value` (binary search on a sorted array). */
export function lowerBound(
    x: Float64Array,
    value: number,
    end = x.length,
): number {
    let low = 0;
    let high = end;
    while (low < high) {
        const middle = (low + high) >>> 1;
        if ((x[middle] as number) < value) {
            low = middle + 1;
        } else {
            high = middle;
        }
    }
    return low;
}

/**
 * The index range `[start, end)` of the points to draw for the x-range `[from, to]` of a sorted
 * series: the points inside, plus `margin` on each side (one by default), so the segment that
 * enters the plot from a point outside it is drawn. A smooth curve takes two: the shape of the
 * entering segment depends on the point before it. With `gaps` (the series' y, for a line that
 * runs over its missing points), a missing point outside does not count: the range reaches the
 * point the line really comes from.
 */
export function visibleRange(
    x: Float64Array,
    from: number,
    to: number,
    margin = 1,
    gaps?: Float64Array,
): readonly [number, number] {
    const length = x.length;
    if (length === 0) {
        return [0, 0];
    }
    let start = lowerBound(x, from);
    // the first index whose x is > `to`
    let end = lowerBound(x, to);
    while (end < length && (x[end] as number) <= to) {
        end++;
    }
    for (let kept = 0; start > 0 && kept < margin; ) {
        start--;
        if (!gaps || !Number.isNaN(gaps[start])) kept++;
    }
    for (let kept = 0; end < length && kept < margin; end++) {
        if (!gaps || !Number.isNaN(gaps[end])) kept++;
    }
    return [start, end];
}
