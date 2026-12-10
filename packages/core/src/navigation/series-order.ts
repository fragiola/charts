// A series' points in x order, for keyboard navigation: a sorted series is its own order; an
// unsorted one (a scatter) gets a permutation sorted by x, built once per stored series on first
// use, so "next point" moves right on screen, not to the next index of the data.
import type { StoredSeries } from "../data/create-chart-data.ts";
import { streamWork } from "../data/stream-work.ts";

export interface SeriesOrder {
    readonly length: number;
    /** the data index of the point at a rank (its place in x order) */
    indexAt(rank: number): number;
    /** the rank of a data index */
    rankOf(index: number): number;
    /** the first rank whose x is ≥ `value` (`length` when none) */
    rankAtX(value: number): number;
    /** the first rank whose x is > `value` (`length` when none) */
    rankAfterX(value: number): number;
}

const orders = new WeakMap<StoredSeries, SeriesOrder>();

/** The first rank whose x is ≥ `value` (or > `value` when `after`): a binary search. */
function lowerRank(
    length: number,
    xAt: (rank: number) => number,
    value: number,
    after = false,
): number {
    let low = 0;
    let high = length;
    while (low < high) {
        const middle = (low + high) >>> 1;
        const x = xAt(middle);
        if (x < value || (after && x === value)) low = middle + 1;
        else high = middle;
    }
    return low;
}

/** An unsorted series' points by x, and each point's rank: the first `length` entries. */
interface Permutation {
    byX: Uint32Array;
    ranks: Uint32Array;
    length: number;
    first: number;
}

/** By a stored series' lineage: the permutation grows with the series. */
const permutations = new WeakMap<object, Permutation>();

/**
 * The permutation of an unsorted series. Points appended in x order (each at or after every
 * point before it) join its end, read once each; anything else (an appended point that belongs
 * earlier, a dropped head) sorts the series again.
 */
function permutationOf(stored: StoredSeries): Permutation {
    const { x, length } = stored;
    const known = permutations.get(stored.lineage);
    if (known && known.first === stored.first && known.length <= length) {
        // the last point it holds may have been updated since: placed again with the new ones
        const from = Math.max(0, known.length - 1);
        let inOrder = from === 0 || known.ranks[from] === from;
        let before =
            from > 0
                ? (x[known.byX[from - 1] as number] as number)
                : Number.NEGATIVE_INFINITY;
        for (let i = from; inOrder && i < length; i++) {
            const value = x[i] as number;
            inOrder = value >= before;
            before = value;
        }
        streamWork.read += length - from + 1;
        if (inOrder) {
            if (known.byX.length < length) {
                const size = Math.max(1024, length * 2);
                const byX = new Uint32Array(size);
                const ranks = new Uint32Array(size);
                byX.set(known.byX.subarray(0, known.length));
                ranks.set(known.ranks.subarray(0, known.length));
                streamWork.read += known.length * 2;
                streamWork.written += known.length * 2;
                known.byX = byX;
                known.ranks = ranks;
            }
            // in x order and in index order: a new point's rank is its index
            for (let i = from; i < length; i++) {
                known.byX[i] = i;
                known.ranks[i] = i;
            }
            streamWork.written += (length - from) * 2;
            known.length = length;
            return known;
        }
    }
    const byX = new Uint32Array(length);
    for (let i = 0; i < length; i++) byX[i] = i;
    // a point with no x has no place: after every point that has one, in index order
    byX.sort((a, b) => {
        const left = x[a] as number;
        const right = x[b] as number;
        if (left === right) return a - b;
        if (Number.isNaN(left) || Number.isNaN(right)) {
            return Number.isNaN(left) === Number.isNaN(right)
                ? a - b
                : Number.isNaN(left)
                  ? 1
                  : -1;
        }
        return left - right;
    });
    const ranks = new Uint32Array(length);
    for (let rank = 0; rank < length; rank++) {
        ranks[byX[rank] as number] = rank;
    }
    const made = { byX, ranks, length, first: stored.first };
    permutations.set(stored.lineage, made);
    return made;
}

/** The x order of a stored series. */
export function seriesOrder(stored: StoredSeries): SeriesOrder {
    let order = orders.get(stored);
    if (order) return order;
    const { x, length } = stored;
    if (stored.sorted) {
        order = {
            length,
            indexAt: (rank) => rank,
            rankOf: (index) => index,
            rankAtX: (value) =>
                lowerRank(length, (rank) => x[rank] as number, value),
            rankAfterX: (value) =>
                lowerRank(length, (rank) => x[rank] as number, value, true),
        };
    } else {
        const { byX, ranks } = permutationOf(stored);
        order = {
            length,
            indexAt: (rank) => byX[rank] as number,
            rankOf: (index) => ranks[index] as number,
            rankAtX: (value) =>
                lowerRank(
                    length,
                    (rank) => x[byX[rank] as number] as number,
                    value,
                ),
            rankAfterX: (value) =>
                lowerRank(
                    length,
                    (rank) => x[byX[rank] as number] as number,
                    value,
                    true,
                ),
        };
    }
    orders.set(stored, order);
    return order;
}

/** By stored series: its columns swapped, so a y order is an x order. */
const swappedSeries = new WeakMap<StoredSeries, StoredSeries>();
/** By a stored series' lineage: its swapped series' own lineage (its permutation grows with it). */
const swappedLineages = new WeakMap<object, object>();

/**
 * The order a series' points are laid along: its x order, or for a series that stands on a y
 * axis (a horizontal rule, its categories on y) its y order. Built once per stored series.
 */
export function alongOrder(
    stored: StoredSeries,
    horizontal: boolean,
): SeriesOrder {
    if (!horizontal) return seriesOrder(stored);
    let swapped = swappedSeries.get(stored);
    if (!swapped) {
        let lineage = swappedLineages.get(stored.lineage);
        if (!lineage) {
            lineage = {};
            swappedLineages.set(stored.lineage, lineage);
        }
        swapped = {
            ...stored,
            x: stored.y,
            y: stored.x,
            sorted: false,
            lineage,
        };
        swappedSeries.set(stored, swapped);
    }
    return seriesOrder(swapped);
}

/**
 * The index of the point whose place is nearest `value` in an order (`placeAt`: a point's place;
 * `has`: it can be chosen, so a gap is passed over); -1 when none can be.
 */
export function nearestInOrder(
    order: SeriesOrder,
    placeAt: (index: number) => number,
    has: (index: number) => boolean,
    value: number,
): number {
    const rank = order.rankAtX(value);
    let left = rank - 1;
    while (left >= 0 && !has(order.indexAt(left))) left--;
    let right = rank;
    while (right < order.length && !has(order.indexAt(right))) right++;
    if (left < 0 && right >= order.length) return -1;
    if (left < 0) return order.indexAt(right);
    if (right >= order.length) return order.indexAt(left);
    const a = order.indexAt(left);
    const b = order.indexAt(right);
    return Math.abs(placeAt(a) - value) <= Math.abs(placeAt(b) - value) ? a : b;
}
