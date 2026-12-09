import type { Range } from "./range.ts";

/** Categories laid out as equal bands along a range (bars). */
export interface BandScale {
    readonly kind: "band";
    readonly domain: readonly string[];
    readonly range: Range;
    /** distance from one band's start to the next one's */
    readonly step: number;
    /** a band's width: the step less the inner padding */
    readonly bandwidth: number;
    /**
     * the bands shown, as a span of band places (`[0, count]` when every band is shown): band
     * `i` is the place `i` to `i + 1`, so `[2.5, 6]` starts halfway through the third band
     */
    readonly shown: Range;
    /** the start pixel of a category's band (the lower coordinate), `NaN` when unknown */
    map(category: string): number;
    /** the start pixel of the band at `index` (the lower coordinate) */
    position(index: number): number;
    /** the index of the band under a pixel, or -1 (in the padding or outside) */
    indexAt(pixel: number): number;
    /** the band place of a pixel (what `shown` counts in): band `i` starts at `i` */
    invert(pixel: number): number;
}

export interface BandScaleOptions {
    readonly domain: readonly string[];
    readonly range: Range;
    /** the share of a step between bands, 0–1 (default 0) */
    readonly paddingInner?: number;
    /** the space before the first and after the last band, in steps (default 0) */
    readonly paddingOuter?: number;
    /**
     * where the bands sit in the space the outer padding leaves: 0 at the range's start, 0.5 in
     * the middle (default), 1 at its end
     */
    readonly align?: number;
    /** the bands shown (a zoom or a pan), in band places; default: all of them */
    readonly shown?: Range;
}

/**
 * A band scale. A reversed range (`[width, 0]`, right to left) lays the first category at the
 * range's start, so the bands mirror; positions are always a band's lower coordinate. With
 * `shown`, the range shows that span of bands and the others lie outside it.
 */
export function createBandScale(options: BandScaleOptions): BandScale {
    const { domain, range } = options;
    const paddingInner = Math.min(1, Math.max(0, options.paddingInner ?? 0));
    const paddingOuter = Math.max(0, options.paddingOuter ?? 0);
    const align = Math.min(1, Math.max(0, options.align ?? 0.5));
    const count = domain.length;
    const given = options.shown;
    const span: Range =
        given && given[1] > given[0] && Number.isFinite(given[1] - given[0])
            ? given
            : [0, count];
    const slots = span[1] - span[0];
    const reversed = range[1] < range[0];
    const low = Math.min(range[0], range[1]);
    const high = Math.max(range[0], range[1]);
    const step =
        (high - low) / Math.max(1, slots - paddingInner + paddingOuter * 2);
    const bandwidth = step * (1 - paddingInner);
    // the pixel of the first place shown, from the range's start
    const start = low + (high - low - step * (slots - paddingInner)) * align;
    const indexes = new Map(domain.map((category, index) => [category, index]));

    /** a place's distance from the range's start, along the bands */
    const forward = (place: number) => start + (place - span[0]) * step;
    const position = (index: number): number =>
        reversed ? low + high - forward(index) - bandwidth : forward(index);
    const invert = (pixel: number): number =>
        step > 0
            ? ((reversed ? low + high - pixel : pixel) - start) / step + span[0]
            : span[0];

    return {
        kind: "band",
        domain,
        range,
        step,
        bandwidth,
        shown: span,
        position,
        invert,
        map: (category) => {
            const index = indexes.get(category);
            return index === undefined ? Number.NaN : position(index);
        },
        indexAt: (pixel) => {
            if (step <= 0) {
                return -1;
            }
            const place = invert(pixel);
            const slot = Math.floor(place);
            if (
                slot < 0 ||
                slot >= count ||
                (place - slot) * step > bandwidth
            ) {
                return -1;
            }
            return slot;
        },
    };
}
