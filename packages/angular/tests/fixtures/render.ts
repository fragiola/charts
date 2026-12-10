// Renders a test's standalone component (zoneless, OnPush: Angular 22's defaults) and settles it:
// the root renders a change of the chart in a microtask, and the afterRender hooks (the parts'
// attach and presence) run at the end of each render.
import type { Type } from "@angular/core";
import { type ComponentFixture, TestBed } from "@angular/core/testing";
import type { ChartContextValue } from "../../src/index.ts";

export interface Rendered<C> {
    readonly fixture: ComponentFixture<C>;
    readonly component: C;
    readonly element: HTMLElement;
}

/** Creates the component, renders it and waits until it is stable. */
export async function render<C>(type: Type<C>): Promise<Rendered<C>> {
    const fixture = TestBed.createComponent(type);
    await fixture.whenStable();
    return {
        fixture,
        component: fixture.componentInstance,
        element: fixture.nativeElement as HTMLElement,
    };
}

/** Waits for the renders a change scheduled (the root's microtask, Angular's own). */
export async function settle(
    fixture: ComponentFixture<unknown>,
): Promise<void> {
    await Promise.resolve();
    await fixture.whenStable();
}

/** A place a test component puts the chart of `injectChartRef` or `[chartRef]` into. */
export interface Into {
    current: ChartContextValue | null;
}
