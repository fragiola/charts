// The view transform of a family drawn on two cartesian axes (Epic G): its marks are buffers in
// data space, and its axes as drawn now map them to pixels, so the engine's own zoom and pan (the
// viewport commands) are transform steps. A value on a band axis is a category index, placed at
// its band's middle, as the cartesian series' points are.
import type { AxisView } from "../engine/engine-types.ts";
import {
    identityTransform,
    pointTransform,
    type ViewTransform,
} from "./view-transform.ts";

/**
 * The transform of the data space of two axes to the pixels they are drawn at now (a band axis:
 * category `i` at its band's middle); the identity when either axis is missing.
 */
export function cartesianTransform(
    axisBy: { readonly [axisId: string]: AxisView },
    xAxisId: string,
    yAxisId: string,
): ViewTransform {
    const x = axisBy[xAxisId]?.scale;
    const y = axisBy[yAxisId]?.scale;
    if (!x || !y) return identityTransform();
    return pointTransform(x, y);
}
