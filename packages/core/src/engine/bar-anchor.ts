import type { ViewTransform } from "../coord/view-transform.ts";
import type { BarRect } from "../geometry/bar-rects.ts";

/** A bar series view's rectangles in its axes' space (index order), and their transform. */
interface BarSource {
    readonly rects: readonly BarRect[];
    readonly transform: ViewTransform;
}

const sources = new WeakMap<object, BarSource>();

/** Called by the view when it makes a bar series view. */
export function setBarSource(view: object, source: BarSource): void {
    sources.set(view, source);
}

/**
 * The pixel anchor of one bar of a bar series view, found by index without mapping the series'
 * other bars (a zoom step reads one bar, not all of them). Undefined when no bar is drawn there
 * or the view is not a bar view of this engine.
 */
export function barAnchorAt(
    view: object,
    index: number,
): { readonly px: number; readonly py: number } | undefined {
    const source = sources.get(view);
    if (!source) return undefined;
    const { rects, transform } = source;
    let low = 0;
    let high = rects.length;
    while (low < high) {
        const middle = (low + high) >>> 1;
        if ((rects[middle] as BarRect).index < index) low = middle + 1;
        else high = middle;
    }
    const bar = rects[low];
    if (!bar || bar.index !== index) return undefined;
    return {
        px: transform.x.map(bar.anchorX),
        py: transform.y.map(bar.anchorY),
    };
}
