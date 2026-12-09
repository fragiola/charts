import type { BandScale } from "./create-band-scale.ts";
import type { LinearScale } from "./create-linear-scale.ts";
import type { LogScale } from "./create-log-scale.ts";
import type { TimeScale } from "./create-time-scale.ts";

/** A map of a point's value to its pixel along an axis, and back. */
export interface PointScale {
    map(value: number): number;
    invert(pixel: number): number;
}

const centred = new WeakMap<BandScale, PointScale>();

/**
 * What a point (of a line, an area or a scatter series) is placed with along an axis: the
 * scale's own map, and on a band axis the middle of the value's band (category `i` is the value
 * `i`; a value between two categories lies between their middles). The same object for the same
 * scale. A bar is placed by its band instead (`BandScale.position`).
 */
export function pointScale(
    scale: LinearScale | TimeScale | LogScale | BandScale,
): PointScale {
    if (scale.kind !== "band") return scale;
    let known = centred.get(scale);
    if (!known) {
        const half = scale.bandwidth / 2;
        // the middle of a band in band places (what `invert` counts in)
        const middle = scale.step > 0 ? half / scale.step : 0;
        known = Object.freeze({
            map: (value: number) => scale.position(value) + half,
            invert: (pixel: number) => scale.invert(pixel) - middle,
        });
        centred.set(scale, known);
    }
    return known;
}
