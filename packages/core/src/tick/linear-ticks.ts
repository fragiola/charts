// "Nice" linear ticks: multiples of 1, 2 or 5 × 10^n, about `count` of them, inside the domain.
// Written from the behaviour of d3-array's ticks (read only, nothing copied): the step is the
// span divided by the count, moved to the nearest of 1, 2, 5 or 10 times its power of ten.

const SQRT_50 = Math.sqrt(50);
const SQRT_10 = Math.sqrt(10);
const SQRT_2 = Math.SQRT2;

/** The 1-2-5 step for about `count` ticks between `start` and `end` (0 when degenerate). */
export function linearTickStep(
    start: number,
    end: number,
    count: number,
): number {
    const span = Math.abs(end - start);
    if (!(span > 0) || !(count > 0) || !Number.isFinite(span)) {
        return 0;
    }
    const raw = span / count;
    const exponent = Math.floor(Math.log10(raw));
    const error = raw / 10 ** exponent;
    const factor =
        error >= SQRT_50 ? 10 : error >= SQRT_10 ? 5 : error >= SQRT_2 ? 2 : 1;
    // the step as its decimal says it: `5 * 10 ** 49` is a bit under 5e49
    return Number(`${factor}e${exponent}`);
}

/** Never more ticks than this, whatever the count asked. */
const MAX_TICKS = 1000;

/**
 * Tick values on 1-2-5 steps, ascending, inside `[min(start, end), max(start, end)]`. Values are
 * computed as `index × step` (or `index ÷ (1 / step)` for small steps), so 0.3 is 0.3, not
 * 0.30000000000000004, and zero is never `-0`. An end that is a tick but for its last bit (a
 * domain widened to its ticks, `0.1 × 3`) keeps its tick. A domain with no width has one tick,
 * its value; one that is not finite has none.
 */
export function linearTicks(
    start: number,
    end: number,
    count: number,
): number[] {
    const low = Math.min(start, end);
    const high = Math.max(start, end);
    if (low === high && Number.isFinite(low)) {
        return [low + 0];
    }
    const step = linearTickStep(low, high, Math.min(count, MAX_TICKS));
    if (step === 0) {
        return [];
    }
    // an end within a billionth of a step of a tick is that tick
    const slack = 1e-9;
    const ticks: number[] = [];
    if (step >= 1) {
        const first = Math.ceil(low / step - slack);
        const last = Math.floor(high / step + slack);
        for (let i = first; i <= last; i++) {
            // `+ 0`: -0 (the index -0 of a domain that starts below zero) is 0
            ticks.push(i * step + 0);
        }
    } else {
        const inverse = Math.round(1 / step);
        const first = Math.ceil(low * inverse - slack);
        const last = Math.floor(high * inverse + slack);
        for (let i = first; i <= last; i++) {
            ticks.push(i / inverse + 0);
        }
    }
    return ticks;
}
