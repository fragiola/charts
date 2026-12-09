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
        /** a media feature changes: its listeners run */
        change(media: string) {
            for (const query of queries) {
                if (query.media !== media) continue;
                for (const listener of [...query.listeners]) listener();
            }
        },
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

    it("calls back when a media feature a theme follows changes: the scheme, forced colours, the contrast", () => {
        const page = fakeWindow(1);
        const host = canvasHostOf(canvasIn(page.view));
        let changes = 0;
        const stop = host.observeTheme(() => {
            changes += 1;
        });
        const media = page.armed().map((query) => query.media);
        expect(media).toEqual([
            "(prefers-color-scheme: dark)",
            "(forced-colors: active)",
            "(prefers-contrast: more)",
        ]);
        page.change("(forced-colors: active)");
        page.change("(prefers-color-scheme: dark)");
        expect(changes).toBe(2);
        stop();
        expect(page.armed()).toEqual([]);
    });

    it("calls back when a theme attribute changes on the root, on the canvas or on one of its ancestors", () => {
        const page = fakeWindow(1);
        const observed = new Map<unknown, readonly string[]>();
        let deliver: (() => void) | undefined;
        class Observer {
            constructor(callback: () => void) {
                deliver = callback;
            }
            observe(target: unknown, options: { attributeFilter: string[] }) {
                observed.set(target, options.attributeFilter);
            }
            disconnect() {
                observed.clear();
            }
        }
        // html > body > section[data-theme] > #shadow-root > div > canvas
        const node = (name: string, parent: object | null, host?: object) => ({
            name,
            nodeType: name === "#shadow-root" ? 11 : 1,
            parentNode: parent,
            ...(host ? { host } : {}),
        });
        const html = node("html", null);
        const body = node("body", html);
        const section = node("section", body);
        const shadow = node("#shadow-root", null, section);
        const wrapper = node("div", shadow);
        const canvas = {
            ...node("canvas", wrapper),
            ownerDocument: {
                defaultView: { ...page.view, MutationObserver: Observer },
                documentElement: html,
            },
        };
        let changes = 0;
        const stop = canvasHostOf(canvas as unknown as Element).observeTheme(
            () => {
                changes += 1;
            },
        );
        const names = [...observed.keys()].map(
            (target) => (target as { name: string }).name,
        );
        // elements only, through a shadow root to its host, up to the root
        expect(names.sort()).toEqual(
            ["body", "canvas", "div", "html", "section"].sort(),
        );
        // the root's inline style is a theme's; an ancestor's is written by a drag or a resize
        expect(observed.get(html)).toEqual(["data-theme", "class", "style"]);
        expect(observed.get(section)).toEqual(["data-theme", "class"]);
        expect(observed.get(canvas)).toEqual(["data-theme", "class"]);
        deliver?.();
        expect(changes).toBe(1);
        stop();
        expect(observed.size).toBe(0);
    });

    it("observes the canvas' device pixel box through its own window's ResizeObserver", () => {
        const page = fakeWindow(1.5);
        const observed: { target: unknown; options: unknown }[] = [];
        let deliver: ((entries: unknown[]) => void) | undefined;
        let disconnected = false;
        class Observer {
            constructor(callback: (entries: unknown[]) => void) {
                deliver = callback;
            }
            observe(target: unknown, options: unknown) {
                observed.push({ target, options });
            }
            disconnect() {
                disconnected = true;
            }
        }
        const canvas = canvasIn({ ...page.view, ResizeObserver: Observer });
        const host = canvasHostOf(canvas);
        const sizes: number[][] = [];
        const stop = host.observeDeviceSize?.(canvas, (width, height) =>
            sizes.push([width, height]),
        );
        expect(observed).toEqual([
            { target: canvas, options: { box: "device-pixel-content-box" } },
        ]);
        deliver?.([
            {
                devicePixelContentBoxSize: [
                    { inlineSize: 451, blockSize: 150 },
                ],
            },
        ]);
        // an entry without the box (a browser that has none) says nothing
        deliver?.([{}]);
        expect(sizes).toEqual([[451, 150]]);
        stop?.();
        expect(disconnected).toBe(true);
        // and a window without the observer is no error
        const bare = canvasHostOf(canvasIn(page.view));
        expect(() =>
            bare.observeDeviceSize?.(canvas, () => {})(),
        ).not.toThrow();
    });
});
