// The one place the core writes a style (the guard test's only exception, AGENTS.md rule 2): the
// plot's `touch-action: none`, without which a browser takes touches for its own scroll and zoom
// and cancels the chart's pan and pinch. Only this property.

/**
 * What the browser may still do with a touch on the plot: nothing (`"none"`), or the page's own
 * scroll along one direction (`"pan-y"`, `"pan-x"`), for a chart in a page that scrolls.
 */
export type TouchAction = "none" | "pan-x" | "pan-y";

/** Keeps the browser's own touch panning and zooming off the plot (the engine runs them). */
export function writeTouchAction(
    element: Element,
    action: TouchAction = "none",
): void {
    (element as HTMLElement).style.setProperty("touch-action", action);
}

/** Removes what {@link writeTouchAction} wrote. */
export function clearTouchAction(element: Element): void {
    (element as HTMLElement).style.removeProperty("touch-action");
}
