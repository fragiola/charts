// A logarithmic scale: equal ratios at equal distances. Its domain must be strictly positive
// (or strictly negative: the scale mirrors); a value of the wrong sign, or zero, maps to NaN.
// Ticks are the powers of the base, with 2 and 5 times them when the domain spans few decades,
// every few powers when it spans many, and linear ticks when it holds no power at all.
// A domain that reaches zero or is not finite never throws: it maps to NaN and has no tick.
// Written from the behaviour of d3-scale's log scale (read only, nothing copied).
import { linearTicks } from "../tick/linear-ticks.ts";
import type { Range } from "./range.ts";

/** `multiple × base^power`, exact in base ten (`2e-5` is 0.00002, not 0.000020000000000000002). */
function tickValue(multiple: number, base: number, power: number): number {
    return base === 10 && Number.isInteger(power)
        ? Number(`${multiple}e${power}`)
        : multiple * base ** power;
}

export interface LogScale {
    readonly kind: "log";
    readonly domain: Range;
    readonly range: Range;
    readonly base: number;
    map(value: number): number;
    invert(pixel: number): number;
    /** the domain widened to whole powers of the base */
    nice(): LogScale;
    /** tick values inside the domain, ascending */
    ticks(count?: number): number[];
}

export interface LogScaleOptions {
    readonly domain: Range;
    readonly range: Range;
    /** default 10 */
    readonly base?: number;
}

export function createLogScale(options: LogScaleOptions): LogScale {
    const { domain, range } = options;
    const base = options.base ?? 10;
    const sign = domain[0] < 0 && domain[1] < 0 ? -1 : 1;
    const log = (value: number) => Math.log(sign * value) / Math.log(base);
    const l0 = log(domain[0]);
    const l1 = log(domain[1]);
    const span = l1 - l0;
    const map = (value: number): number => {
        if (!(sign * value > 0)) return Number.NaN;
        if (span === 0) return (range[0] + range[1]) / 2;
        return range[0] + ((log(value) - l0) / span) * (range[1] - range[0]);
    };
    const invert = (pixel: number): number => {
        const t =
            range[1] === range[0]
                ? 0
                : (pixel - range[0]) / (range[1] - range[0]);
        return sign * base ** (l0 + t * span);
    };
    const scale: LogScale = {
        kind: "log",
        domain,
        range,
        base,
        map,
        invert,
        nice: () => {
            const low = Math.min(l0, l1);
            const high = Math.max(l0, l1);
            if (!Number.isFinite(low) || !Number.isFinite(high)) return scale;
            const lo = sign * tickValue(1, base, Math.floor(low));
            const hi = sign * tickValue(1, base, Math.ceil(high));
            const ascending = l0 <= l1;
            return createLogScale({
                domain: ascending === sign > 0 ? [lo, hi] : [hi, lo],
                range,
                base,
            });
        },
        ticks: (count = 10) => {
            const low = Math.min(l0, l1);
            const high = Math.max(l0, l1);
            if (!Number.isFinite(low) || !Number.isFinite(high) || !(count > 0))
                return [];
            const lo = Math.min(sign * domain[0], sign * domain[1]);
            const hi = Math.max(sign * domain[0], sign * domain[1]);
            const mirror = (values: number[]) =>
                sign > 0 ? values : values.map((value) => -value).reverse();
            // a domain with no width has one tick: its value
            if (lo === hi) return mirror([lo]);
            const decades = Math.ceil(high) - Math.floor(low);
            const multiples =
                decades < count / 2 ? (base === 10 ? [1, 2, 5] : [1]) : [1];
            const stride = Math.max(1, Math.ceil(decades / count));
            const out: number[] = [];
            for (
                let power = Math.floor(low);
                power <= Math.ceil(high);
                power += stride
            ) {
                for (const multiple of multiples) {
                    const value = tickValue(multiple, base, power);
                    if (value >= lo * (1 - 1e-12) && value <= hi * (1 + 1e-12))
                        out.push(value);
                }
            }
            // a domain inside one decade may hold a single power, or none: linear ticks then
            return mirror(out.length < 2 ? linearTicks(lo, hi, count) : out);
        },
    };
    return Object.freeze(scale);
}
