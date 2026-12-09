import type { AxisView } from "./engine-types.ts";

/**
 * The pixel of a value on an axis, along its dimension: the scale's own map, and for a band axis
 * the pixel of a band place (band `i` starts at `i`, so `2.5` is the middle of the third band's
 * step), the inverse of `scale.invert`. What a brush range or a crosshair on any axis is drawn at.
 */
export function axisPixel(axis: AxisView, value: number): number {
    const { scale } = axis;
    if (scale.kind !== "band") return scale.map(value);
    // a band's position is its lower coordinate: its far side on a mirrored axis
    return (
        scale.position(value) +
        (scale.range[1] < scale.range[0] ? scale.bandwidth : 0)
    );
}
