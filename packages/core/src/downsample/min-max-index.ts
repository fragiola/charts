// A block index for min-max decimation: for every block of `BLOCK` consecutive points, where its
// lowest and its highest value are. A wide range then reads one entry per whole block instead of
// every point (1 M points at full range: about 16 k entries plus the bucket edges, instead of
// 1 M), with the same result as the full scan.
//
// A block that is complete never changes, so the index of a growing series grows with it
// (`createGrowingMinMaxIndex`): an append reads the points of the blocks it completed, and a
// series that drops its head keeps its blocks, which are counted from the first point the series
// was ever given (`shift`).
import type { SeriesData } from "../data/series-data.ts";
import { streamWork } from "../data/stream-work.ts";

/** Points per block. */
export const MIN_MAX_BLOCK = 64;

export interface MinMaxIndex {
    readonly block: number;
    /**
     * how far into its block the series' first point is: block `b` holds the points
     * `b × block - shift` to `(b + 1) × block - shift` (the first block is whole only when 0)
     */
    readonly shift: number;
    /** per whole block: the place in the block of its lowest y (the first on a tie) */
    readonly low: Uint8Array;
    /** per whole block: the place in the block of its highest y (the first on a tie) */
    readonly high: Uint8Array;
}

/** The block index of a series that grows at its end and may lose points at its start. */
export interface GrowingMinMaxIndex {
    /**
     * The index of the series' points now: `y` holds them, and `first` is how many points left
     * its head since the index was made. Only the blocks completed since the last call are
     * read. Undefined while a point has no value (`NaN`): the decimation then scans every
     * point, as gaps must break the line.
     */
    of(y: Float64Array, first: number): MinMaxIndex | undefined;
}

/** Creates the block index of a growing series, empty. */
export function createGrowingMinMaxIndex(): GrowingMinMaxIndex {
    const block = MIN_MAX_BLOCK;
    let low = new Uint8Array(0);
    let high = new Uint8Array(0);
    /** the block the arrays start at, and the block after the last one indexed */
    let base = 0;
    let done = -1;
    /** the last point without a value among the indexed ones, counted from the first ever given */
    let lastGap = -1;
    return {
        of(y, first) {
            const end = first + y.length;
            const firstBlock = Math.floor(first / block);
            // the last point may still change (`update`): its block is not complete yet
            const whole = Math.max(firstBlock, Math.floor((end - 1) / block));
            // an earlier snapshot of the series, read after its head was let go: no index for it
            if (done >= 0 && firstBlock < base) return undefined;
            if (done < 0) {
                base = firstBlock;
                done = firstBlock;
            }
            if (whole - base > low.length) {
                // more blocks than there is room for: twice the blocks in use, from the first
                const size = Math.max(256, 2 * (whole - firstBlock));
                const grownLow = new Uint8Array(size);
                const grownHigh = new Uint8Array(size);
                const kept = Math.max(0, done - firstBlock);
                grownLow.set(
                    low.subarray(firstBlock - base, firstBlock - base + kept),
                );
                grownHigh.set(
                    high.subarray(firstBlock - base, firstBlock - base + kept),
                );
                streamWork.read += kept * 2;
                streamWork.written += kept * 2;
                low = grownLow;
                high = grownHigh;
                base = firstBlock;
            }
            for (let b = Math.max(done, firstBlock); b < whole; b++) {
                const start = b * block - first;
                // a block the head cut into: only its points still there, for their gaps (the
                // decimation never reads its entry)
                const from = start < 0 ? -start : 0;
                let min = from;
                let max = from;
                for (let j = from; j < block; j++) {
                    const value = y[start + j] as number;
                    if (Number.isNaN(value)) {
                        lastGap = first + start + j;
                        continue;
                    }
                    if (value < (y[start + min] as number)) min = j;
                    if (value > (y[start + max] as number)) max = j;
                }
                low[b - base] = min;
                high[b - base] = max;
                streamWork.read += block;
                streamWork.written += 2;
            }
            done = Math.max(done, whole);
            if (lastGap >= first) return undefined;
            // the points after the last whole block: few, checked every time
            const tail = Math.max(0, whole * block - first);
            for (let i = tail; i < y.length; i++) {
                if (Number.isNaN(y[i] as number)) return undefined;
            }
            streamWork.read += y.length - tail;
            return {
                block,
                shift: first - firstBlock * block,
                low: low.subarray(firstBlock - base, whole - base),
                high: high.subarray(firstBlock - base, whole - base),
            };
        },
    };
}

/**
 * The block index of a series, or undefined when its y has a gap (`NaN`): the decimation then
 * scans every point, as gaps must break the line.
 */
export function createMinMaxIndex(data: SeriesData): MinMaxIndex | undefined {
    return createGrowingMinMaxIndex().of(data.y, 0);
}
