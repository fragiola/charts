// From Flow (fragiola/flow, packages/angular/src/lib/utils/helpers.ts, itself Splitter's and
// Tree's), same author and licence: the host element, its teardown and the inputs that take an
// attribute's text.
import { DestroyRef, ElementRef, inject } from "@angular/core";

/** The host element of the directive (or component) being created. */
export function injectHost<E extends Element = HTMLElement>(): E {
    return inject<ElementRef<E>>(ElementRef).nativeElement;
}

/** Runs `teardown` when the directive (or component) being created is destroyed. */
export function onDestroy(teardown: () => void): void {
    inject(DestroyRef).onDestroy(teardown);
}

/** `true` for a bare attribute (`<rect chartBrush focusable>`), else the value as a boolean. */
export function booleanInput(value: unknown): boolean {
    return value === "" || (value !== "false" && Boolean(value));
}

/** Like {@link booleanInput}, keeping `undefined` (the core's default). */
export function optionalBoolean(value: unknown): boolean | undefined {
    return value === undefined || value === null
        ? undefined
        : booleanInput(value);
}

/** A number input that also takes its attribute's text (`max="100"`), keeping `undefined`. */
export function optionalNumber(value: unknown): number | undefined {
    if (value === undefined || value === null || value === "") return undefined;
    const number = typeof value === "number" ? value : Number(value);
    return Number.isNaN(number) ? undefined : number;
}
