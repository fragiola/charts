import type { Range } from "./range.ts";

/** The domain of an axis with no value at all, by scale. */
const EMPTY: { readonly [scale: string]: Range } = {
    linear: [0, 1],
    time: [0, 1],
    log: [1, 10],
};

const DAY = 86_400_000;

/**
 * A domain an axis can draw: `domain` itself when it has a width, else a domain around its one
 * value (flat, all-zero or single-point data), or the scale's default when there is none (empty
 * data, a non-finite end).
 *
 * - linear: zero becomes `[0, 1]`, another value `v` becomes `[v - |v| / 2, v + |v| / 2]`;
 * - time: one instant becomes the day around it (twelve hours each side);
 * - log: one value becomes the decade each side of it.
 */
export function widenDomain(
    domain: Range | undefined,
    scale: "linear" | "time" | "log" = "linear",
): Range {
    if (!domain || !Number.isFinite(domain[0]) || !Number.isFinite(domain[1])) {
        return EMPTY[scale] as Range;
    }
    if (domain[0] !== domain[1]) return domain;
    const value = domain[0];
    if (scale === "time") return [value - DAY / 2, value + DAY / 2];
    if (scale === "log") {
        return value === 0 ? (EMPTY.log as Range) : [value / 10, value * 10];
    }
    if (value === 0) return [0, 1];
    return value > 0 ? [value * 0.5, value * 1.5] : [value * 1.5, value * 0.5];
}
