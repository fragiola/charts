// What the root does with a change of the chart, and the data table with its sort: render it
// before the next task (Flow's `renderSoon`). Zoneless Angular renders a signal's change in a
// later task, so whatever reads the page right after the event (an assistive technology, a test)
// would still see the old view; React and Vue render it before then.
import { ApplicationRef, ErrorHandler, inject } from "@angular/core";

/**
 * @internal Returns a function that ticks the application in a microtask: once per caller and
 * task, none once the application is destroyed, an error of that render to the app's
 * `ErrorHandler`. Call it in an injection context.
 */
export function injectRenderSoon(): () => void {
    const application = inject(ApplicationRef);
    const errorHandler = inject(ErrorHandler);
    let queued = false;
    return () => {
        if (queued) return;
        queued = true;
        queueMicrotask(() => {
            queued = false;
            if (application.destroyed) return;
            try {
                application.tick();
            } catch (error) {
                errorHandler.handleError(error);
            }
        });
    };
}
