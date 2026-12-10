// An axis whose ticks sit on another axis' gridlines (Issue #66, `alignTicks`): the other axis'
// ticks, read as places along this axis' range, are one step apart; this axis gets as many ticks
// on a round step (1, 2, 2.5 or 5 × 10^n), the first a multiple of the step, and the domain that
// puts them at the same places while it covers its data. Both axes are linear.
import type { Range } from "../scale/range.ts";

/** The round steps' leading digits, finest first. */
const MANTISSAS = [1, 2, 2.5, 5] as const;

export interface AlignedTicks {
    readonly domain: Range;
    /** ascending, one per tick of the other axis */
    readonly values: readonly number[];
}

/**
 * The domain and tick values that put an axis' ticks at `positions` (the other axis' tick
 * pixels) along `range` (this axis' pixels, start to end), covering `extent` (its data's
 * `[low, high]`). Undefined when there is nothing to align to: under two ticks, a range with no
 * length, or an extent that is not finite.
 */
export function alignedTicks(
    positions: readonly number[],
    range: Range,
    extent: Range,
): AlignedTicks | undefined {
    const length = range[1] - range[0];
    const count = positions.length;
    const [low, high] = extent;
    if (
        count < 2 ||
        length === 0 ||
        !Number.isFinite(low) ||
        !Number.isFinite(high) ||
        low > high
    ) {
        return undefined;
    }
    // the ticks as shares of the range, from its start
    const shares = positions
        .map((position) => (position - range[0]) / length)
        .sort((a, b) => a - b);
    const first = shares[0] as number;
    const share = ((shares[count - 1] as number) - first) / (count - 1);
    if (!(share > 0)) return undefined;
    // the range's start and end in ticks from the first one (start ≤ 0, end ≥ count - 1)
    const start = -first / share;
    const end = (1 - first) / share;
    const span = Math.max(high - low, Math.abs(high) * 1e-12, 1e-300);
    const least = span / (end - start);
    for (
        let exponent = Math.floor(Math.log10(least));
        exponent < 400;
        exponent++
    ) {
        for (const mantissa of MANTISSAS) {
            // the step as its decimal says it (`2.5e-3`, not 2.5 × 0.001)
            const step = Number(`${mantissa}e${exponent}`);
            if (step < least) continue;
            const index = Math.floor(low / step - start);
            if (index + end < high / step) continue;
            // small steps divide by their inverse, so 0.3 is 0.3 (as linearTicks)
            const tickValue =
                step >= 1
                    ? (place: number) => place * step + 0
                    : (place: number) => place / Math.round(1 / step) + 0;
            const values: number[] = [];
            for (let tick = 0; tick < count; tick++) {
                values.push(tickValue(index + tick));
            }
            return {
                domain: [(index + start) * step, (index + end) * step],
                values,
            };
        }
    }
    return undefined;
}
