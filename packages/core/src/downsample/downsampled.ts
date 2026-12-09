/** A downsampled series: the kept points, in their original order, as typed arrays. */
export interface Downsampled {
    readonly x: Float64Array;
    readonly y: Float64Array;
    /** how many points were kept (the arrays may be views of exactly that length) */
    readonly length: number;
    /** the source index range `[start, end)` that was read */
    readonly start: number;
    readonly end: number;
}

export interface DownsampleOptions {
    /** the visible x-range */
    readonly from: number;
    readonly to: number;
    /** min-max: buckets across the range (one per pixel column); LTTB: the points to keep */
    readonly buckets: number;
    /**
     * points kept past each end of the range (min-max; default 1, a straight line's entering
     * segment; 2 for a smooth curve, whose shape there depends on one point more)
     */
    readonly margin?: number;
    /**
     * the line runs over its missing points (min-max): a gap past an end does not count as the
     * point kept there
     */
    readonly connectGaps?: boolean;
}
