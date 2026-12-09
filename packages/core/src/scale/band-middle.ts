import type { AxisDescriptor } from "../model/chart-types.ts";

/** A band axis' inner padding when its descriptor names none: the share of a step between bands. */
export const BAND_PADDING = 0.2;

/** A band axis' inner padding, 0 to 1. */
export function bandPaddingOf(
    axis: Pick<AxisDescriptor, "bandPadding"> | undefined,
): number {
    return Math.min(1, Math.max(0, axis?.bandPadding ?? BAND_PADDING));
}

/**
 * Where a band's middle is from the start of its place, in band places: band `i` is drawn from
 * `i` to `i + 1 - padding` (the rest of the step is the gap to the next band), so its middle is
 * `i + bandMiddle(axis)`, where its bars and points are drawn.
 */
export function bandMiddle(
    axis: Pick<AxisDescriptor, "bandPadding"> | undefined,
): number {
    return (1 - bandPaddingOf(axis)) / 2;
}
