// From Flow (fragiola/flow, packages/angular/src/lib/utils/presence.ts), same author and licence.
// React renders a part only in some states (the crosshair while hovering, the tooltip while there
// is a point, the empty state while there is no data); a directive is on the app's own element, so
// it takes that element out of the document while the part is not shown, a comment keeping its
// place, and puts it back when it is.
import { afterRenderEffect } from "@angular/core";
import { onDestroy } from "./host.ts";

/**
 * Keeps `element` in the document while `shown()`; on destroy, a comment that holds its place
 * goes.
 */
export function bindPresence(element: Element, shown: () => boolean): void {
    let placeholder: Comment | undefined;
    // after a render: the element is in its place in the document by then
    afterRenderEffect({
        write: () => {
            if (shown()) {
                if (placeholder?.parentNode) placeholder.replaceWith(element);
                return;
            }
            if (!element.parentNode) return;
            placeholder ??= element.ownerDocument.createComment("chart-part");
            element.replaceWith(placeholder);
        },
    });
    onDestroy(() => {
        if (placeholder?.parentNode) placeholder.remove();
    });
}
