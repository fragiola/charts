// Sizing (Issue #11): the size comes through the element's own window (never a global), a
// container with no size or that is hidden computes a view that draws nothing and throws
// nothing, and the chart is right again when its size comes back.
import { describe, expect, it } from "vitest";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import { hostOf } from "../../src/engine/chart-host.ts";
import { createFixture } from "../fixtures/chart.ts";
import { createFakeHost, fakeElement } from "../fixtures/fake-host.ts";

const INSETS = { top: 10, bottom: 30, start: 50, end: 10 };

/** A window stand-in: its own ResizeObserver, frames and timers, and nothing global. */
function fakeWindow() {
    const observers: {
        callback: (entries: unknown[]) => void;
        targets: Set<unknown>;
    }[] = [];
    class Observer {
        readonly entry: (typeof observers)[number];
        constructor(callback: (entries: unknown[]) => void) {
            this.entry = { callback, targets: new Set() };
            observers.push(this.entry);
        }
        observe(target: unknown) {
            this.entry.targets.add(target);
        }
        disconnect() {
            this.entry.targets.clear();
        }
    }
    const view = {
        ResizeObserver: Observer,
        requestAnimationFrame: () => 1,
        cancelAnimationFrame: () => {},
        setTimeout: () => 1,
        clearTimeout: () => {},
        performance: { now: () => 0 },
    };
    return {
        view,
        /** what the browser does: the observers of a target get its new content box */
        resize(target: unknown, width: number, height: number) {
            for (const observer of observers) {
                if (!observer.targets.has(target)) continue;
                observer.callback([{ contentRect: { width, height } }]);
            }
        },
        observed: () =>
            observers.reduce((count, entry) => count + entry.targets.size, 0),
    };
}

function elementIn(view: unknown, box = { width: 640, height: 320 }) {
    return {
        ownerDocument: { defaultView: view },
        getBoundingClientRect: () => ({ left: 0, top: 0, ...box }),
    } as unknown as Element;
}

describe("the host of an element's window", () => {
    it("observes the size with the window's own ResizeObserver", () => {
        const page = fakeWindow();
        const element = elementIn(page.view);
        const sizes: unknown[] = [];
        const stop = hostOf(element).observeSize(element, (size) =>
            sizes.push(size),
        );
        expect(page.observed()).toBe(1);
        page.resize(element, 640, 320);
        page.resize(element, 0, 0);
        page.resize(element, 300, 150);
        expect(sizes).toEqual([
            { width: 640, height: 320 },
            { width: 0, height: 0 },
            { width: 300, height: 150 },
        ]);
        stop();
        expect(page.observed()).toBe(0);
        page.resize(element, 10, 10);
        expect(sizes).toHaveLength(3);
    });

    it("an element in another window uses that window, not the first one's", () => {
        const main = fakeWindow();
        const popout = fakeWindow();
        const element = elementIn(popout.view);
        hostOf(element).observeSize(element, () => {});
        expect(main.observed()).toBe(0);
        expect(popout.observed()).toBe(1);
    });

    it("measures once where there is no ResizeObserver", () => {
        const { view } = fakeWindow();
        const element = elementIn({ ...view, ResizeObserver: undefined });
        const sizes: unknown[] = [];
        hostOf(element).observeSize(element, (size) => sizes.push(size));
        expect(sizes).toEqual([{ width: 640, height: 320 }]);
    });

    it("a 0 × 0 box no observer will ever correct is no measure: the size given stays", () => {
        const { view } = fakeWindow();
        const element = elementIn(
            { ...view, ResizeObserver: undefined },
            { width: 0, height: 0 },
        );
        const sizes: unknown[] = [];
        hostOf(element).observeSize(element, (size) => sizes.push(size));
        expect(sizes).toEqual([]);
    });

    it("says so when the element is in no window", () => {
        expect(() => hostOf(elementIn(null))).toThrow(/not in a window/);
    });
});

describe("a container with no size", () => {
    function setup() {
        const { model, data } = createFixture();
        const fake = createFakeHost();
        const engine = createChartEngine({ model, data, host: fake.host });
        engine.adapter.setLayout({ insets: INSETS });
        engine.adapter.attach(fakeElement());
        return { model, data, engine, fake };
    }

    /** Every number a renderer would draw is a number. */
    function expectDrawable(engine: ReturnType<typeof setup>["engine"]) {
        const view = engine.get("view");
        for (const axis of view.axes) {
            for (const tick of axis.ticks) {
                expect(Number.isFinite(tick.position)).toBe(true);
            }
        }
        for (const series of view.series) {
            expect(series.path).not.toContain("NaN");
            expect(series.line).not.toContain("NaN");
            for (let i = 0; i < series.length * 2; i++) {
                expect(Number.isFinite(series.points[i])).toBe(true);
            }
        }
        return view;
    }

    it.each([
        ["hidden: no width and no height", { width: 0, height: 0 }],
        ["collapsed: no height", { width: 800, height: 0 }],
        ["smaller than its insets", { width: 40, height: 30 }],
    ])(
        "%s: a plot with no area, nothing drawn wrong, nothing thrown",
        (_name, size) => {
            const { engine, fake } = setup();
            fake.resize(size);
            const view = expectDrawable(engine);
            expect(view.plot.width * view.plot.height).toBe(0);
            expect(view.plot.width).toBeGreaterThanOrEqual(0);
            expect(view.plot.height).toBeGreaterThanOrEqual(0);
            // nothing is under any pixel of it
            expect(engine.run("hover-at", { x: 50, y: 10 }).ok).toBe(true);
            expect(engine.get("hover")).toBeNull();
            engine.run("hover-at-value", { values: { x: 500_000 } });
            expect(engine.get("hover")).toBeNull();
            // the keyboard still moves the focus: the model does not depend on pixels
            expect(engine.run("key", { key: "ArrowRight" }).ok).toBe(true);
            expect(engine.get("focused-series")).not.toBeNull();
            engine.run("key", { key: "Enter" });
            expect(engine.get("focused-point")).not.toBeNull();
        },
    );

    it("commands still run while it is hidden, and the view is right when the size comes back", () => {
        const { engine, model, fake } = setup();
        const shown = engine.get("view");
        fake.resize({ width: 0, height: 0 });
        expect(
            model.run("viewport.zoom", {
                axisId: "x",
                domain: [100_000, 300_000],
            }).ok,
        ).toBe(true);
        expectDrawable(engine);
        fake.resize({ width: 1000, height: 400 });
        const back = expectDrawable(engine);
        expect(back.plot).toEqual(shown.plot);
        expect(back.axisBy.x?.domain).toEqual([100_000, 300_000]);
        expect(back.series[0]?.path.startsWith("M")).toBe(true);
    });

    it("a resize emits one view change, and the same size none", () => {
        const { engine, fake } = setup();
        const changes: string[] = [];
        engine.subscribe((change) => changes.push(change));
        fake.resize({ width: 500, height: 300 });
        fake.resize({ width: 500, height: 300 });
        expect(changes).toEqual(["view"]);
        expect(engine.get("plot-rect")).toEqual({
            x: 50,
            y: 10,
            width: 440,
            height: 260,
        });
    });

    it("refuses a size that is not one, never a throw", () => {
        const { engine } = setup();
        expect(engine.can("measure", { width: -1, height: 10 })).toBe(false);
        expect(engine.can("measure", { width: "a" } as never)).toBe(false);
    });
});
