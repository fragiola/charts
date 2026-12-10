/**
 * A bubble's radius in CSS pixels on a square-root scale (its area follows its size): `size` over
 * `[0, max]` mapped to `range` (`[min, max]` radius), as `min + (max - min) × √(size / max)`.
 * A size of 0, below 0 or not a number draws no point: 0. What the painters, the points parts and
 * the hover draw and read; an app's size legend reads it too.
 */
export function sizeRadius(
    size: number,
    max: number,
    range: readonly [number, number],
): number {
    if (!(size > 0) || !(max > 0) || !Number.isFinite(size)) return 0;
    const [low, high] = range;
    return low + (high - low) * Math.sqrt(Math.min(1, size / max));
}
