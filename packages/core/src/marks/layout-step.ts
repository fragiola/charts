// The one transform a marks or guides layer follows during a gesture, for every adapter (Epic #43:
// moved from packages/react's `Chart.Marks` and `Chart.Guides`).
import {
    relativeTransform,
    type ViewTransform,
} from "../coord/view-transform.ts";
import { isBufferView, sameLayoutSpace } from "./create-buffer-view.ts";
import type { LayoutView } from "./layout-view.ts";

/**
 * During a zoom, a pan or a layout's drag (`moving`), the marks drawn at rest stay and one
 * transform on their layer follows the viewport: the transform from the layout at rest to the one
 * now, or undefined when the layer is drawn again instead (at rest, a layout off the render
 * pipeline, another layout space, a curved axis, and with `pixelRuns`, a run in pixels along y: a
 * volume pane).
 */
export function layoutStep(
    atRest: LayoutView | undefined,
    current: LayoutView | undefined,
    moving: boolean,
    pixelRuns = false,
): ViewTransform | undefined {
    if (
        !moving ||
        current === undefined ||
        !isBufferView(current) ||
        atRest === undefined ||
        !isBufferView(atRest) ||
        !sameLayoutSpace(atRest, current) ||
        (pixelRuns && current.buffers.runs.some((run) => run.yInPixels))
    ) {
        return undefined;
    }
    return relativeTransform(atRest.transform, current.transform);
}
