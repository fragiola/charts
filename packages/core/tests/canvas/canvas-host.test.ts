// The canvas host of an element's window (Issue #11): the device pixel ratio and its changes come
// from the canvas' own window (a popout's, an iframe's), never from a global.
import { describe, expect, it } from "vitest";
import { canvasHostOf } from "../../src/canvas/canvas-host.ts";

/** A window stand-in whose pixel ratio the test changes, as a zoom or another screen does. */
function fakeWindow(ratio: number) {
    const queries: {
        media: string;
        listeners: Set<() => void>;
    }[] = [];
    const view = {
        devicePixelRatio: ratio,
        matchMedia: (media: string) => {
            const query = { media, listeners: new Set<() => void>() };
            queries.push(query);
            return {
                media,
                matches: false,
                addEventListener: (_type: string, listener: () => void) =>
                    query.listeners.add(listener),
                removeEventListener: (_type: string, listener: () => void) =>
                    query.listeners.delete(listener),
            };
        },
        requestAnimationFrame: () => 1,
        cancelAnimationFrame: () => {},
        setTimeout: () => 1,
        clearTimeout: () => {},
        performance: { now: () => 0 },
        getComputedStyle: () => ({ getPropertyValue: () => "" }),
    };
    return {
        view,
        /** the ratio changes: the query armed on the old one stops matching */
        setRatio(next: number) {
            const armed = queries.filter(
                (query) =>
                    query.media ===
                        `(resolution: ${view.devicePixelRatio}dppx)` &&
                    query.listeners.size > 0,
            );
            view.devicePixelRatio = next;
            for (const query of armed) {
                for (const listener of [...query.listeners]) listener();
            }
        },
        armed: () => queries.filter((query) => query.listeners.size > 0),
    };
}

const canvasIn = (view: unknown) =>
    ({
        ownerDocument: { defaultView: view, documentElement: {} },
    }) as unknown as Element;

describe("the canvas host of an element's window", () => {
    it("reads the pixel ratio of the element's own window", () => {
        expect(canvasHostOf(canvasIn(fakeWindow(2).view)).pixelRatio()).toBe(2);
        expect(canvasHostOf(canvasIn(fakeWindow(0).view)).pixelRatio()).toBe(1);
    });

    it("calls back on every change of the ratio, re-arming its query each time", () => {
        const page = fakeWindow(1);
        const host = canvasHostOf(canvasIn(page.view));
        let changes = 0;
        const stop = host.observePixelRatio(() => {
            changes += 1;
        });
        expect(page.armed().map((query) => query.media)).toEqual([
            "(resolution: 1dppx)",
        ]);
        page.setRatio(2);
        expect(changes).toBe(1);
        expect(host.pixelRatio()).toBe(2);
        // armed on the new ratio, and only on it
        expect(page.armed().map((query) => query.media)).toEqual([
            "(resolution: 2dppx)",
        ]);
        page.setRatio(1.25);
        page.setRatio(1);
        expect(changes).toBe(3);
        stop();
        expect(page.armed()).toEqual([]);
        page.setRatio(3);
        expect(changes).toBe(3);
    });

    it("does without matchMedia where there is none", () => {
        const { view } = fakeWindow(1);
        const host = canvasHostOf(canvasIn({ ...view, matchMedia: undefined }));
        const stop = host.observePixelRatio(() => {});
        expect(() => stop()).not.toThrow();
    });
});
