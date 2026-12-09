// The hover by value: what lets two charts share a crosshair with no shared layout (Issue #11).
import { describe, expect, it } from "vitest";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { dataExtentOf } from "../../src/data/data-extent-of.ts";
import {
    type ChartEngine,
    createChartEngine,
} from "../../src/engine/chart-engine.ts";
import type { Insets } from "../../src/engine/engine-types.ts";
import type { ChartDocument } from "../../src/model/chart-types.ts";
import {
    type ChartModel,
    createChartModel,
} from "../../src/model/create-chart-model.ts";
import { createFixture } from "../fixtures/chart.ts";
import { createFakeHost, fakeElement } from "../fixtures/fake-host.ts";

/** A chart of 1 000 points a second apart, measured without a DOM. */
function chart(size: { width: number; height: number }, insets: Insets) {
    const { model, data } = createFixture();
    const engine = createChartEngine({ model, data });
    engine.adapter.setLayout({ insets });
    engine.run("measure", size);
    return { model, data, engine };
}

const WIDE = { top: 10, bottom: 30, start: 50, end: 10 };
const NARROW = { top: 0, bottom: 0, start: 120, end: 0 };

/**
 * The recipe: each chart's hover is run on the others by value, and each chart's viewport commit
 * is run on the others as it came (a transient step stays transient). Nothing but `subscribe` and
 * `run`.
 */
function sync(
    charts: readonly { model: ChartModel; engine: ChartEngine }[],
    axisId: string,
): () => void {
    let forwarding = false;
    const stops = charts.flatMap((from) => [
        from.engine.subscribe((change) => {
            if (change !== "hover" || forwarding) return;
            const values = from.engine.get("hover-values");
            forwarding = true;
            for (const to of charts) {
                if (to === from) continue;
                if (values && axisId in values) {
                    to.engine.run("hover-at-value", {
                        values: { [axisId]: values[axisId] as number },
                    });
                } else to.engine.run("clear-hover");
            }
            forwarding = false;
        }),
        from.model.subscribe((event) => {
            if (event.meta.synced) return;
            if (event.before.viewport === event.after.viewport) return;
            const domain = event.after.viewport[axisId];
            const options = {
                transient: event.transient,
                meta: { synced: true },
            };
            for (const to of charts) {
                if (to === from) continue;
                if (domain) {
                    to.model.run("viewport.zoom", { axisId, domain }, options);
                } else to.model.run("viewport.reset", { axisId }, options);
            }
        }),
    ]);
    return () => {
        for (const stop of stops) stop();
    };
}

describe("hover-values", () => {
    it("is the pointer's value on every axis, and null with no hover", () => {
        const { engine } = chart({ width: 1000, height: 400 }, WIDE);
        expect(engine.get("hover-values")).toBeNull();
        engine.run("hover-at", { x: 520, y: 190 });
        const values = engine.get("hover-values");
        const { axisBy } = engine.get("view");
        expect(Object.keys(values ?? {}).sort()).toEqual(["x", "y", "y2"]);
        expect(values?.x).toBeCloseTo(axisBy.x?.scale.invert(520) ?? 0, 6);
        expect(values?.y).toBeCloseTo(axisBy.y?.scale.invert(190) ?? 0, 6);
        // the same object while nothing moved
        expect(engine.get("hover-values")).toBe(values);
    });
});

describe("hover-at-value", () => {
    it("hovers the place a value has in this chart, whatever its size", () => {
        const { engine } = chart({ width: 600, height: 200 }, NARROW);
        expect(
            engine.run("hover-at-value", { values: { x: 500_000 } }).ok,
        ).toBe(true);
        const hover = engine.get("hover");
        const scale = engine.get("view").axisBy.x?.scale;
        if (!scale || scale.kind === "band") throw new Error("no scale");
        expect(hover?.x).toBeCloseTo(scale.map(500_000), 6);
        // a dimension with no value: the plot's middle
        expect(hover?.y).toBe(100);
        expect(hover?.target?.x).toBe(500_000);
        expect(engine.is("hovering")).toBe(true);
    });

    it("takes a value on each dimension", () => {
        const { engine } = chart({ width: 600, height: 200 }, NARROW);
        engine.run("hover-at-value", { values: { x: 250_000, y: 5 } });
        const { axisBy } = engine.get("view");
        const hover = engine.get("hover");
        expect(hover?.x).toBeCloseTo(
            axisBy.x?.scale.map(250_000 as never) ?? 0,
        );
        expect(hover?.y).toBeCloseTo(axisBy.y?.scale.map(5 as never) ?? 0);
    });

    it("clears the hover for a value that is not in view", () => {
        const { engine, model } = chart({ width: 600, height: 200 }, NARROW);
        model.run("viewport.zoom", { axisId: "x", domain: [0, 100_000] });
        engine.run("hover-at-value", { values: { x: 50_000 } });
        expect(engine.get("hover")).not.toBeNull();
        engine.run("hover-at-value", { values: { x: 500_000 } });
        expect(engine.get("hover")).toBeNull();
    });

    it("answers an axis it does not have, and a payload that is not values, never a throw", () => {
        const { engine } = chart({ width: 600, height: 200 }, NARROW);
        const unknown = engine.check("hover-at-value", { values: { z: 1 } });
        expect(unknown.ok).toBe(false);
        expect(!unknown.ok && unknown.error).toMatchObject({
            code: "not_found",
            path: "/values/z",
        });
        expect(engine.can("hover-at-value", { values: { x: 1 } })).toBe(true);
        expect(
            engine.can("hover-at-value", { values: { x: "1" } } as never),
        ).toBe(false);
        expect(engine.can("hover-at-value", {} as never)).toBe(false);
        expect(engine.run("hover-at-value", { values: { z: 1 } }).ok).toBe(
            false,
        );
        expect(engine.get("hover")).toBeNull();
    });

    it("answers a name every object has as an axis it does not have, never a throw", () => {
        const { engine } = chart({ width: 600, height: 200 }, NARROW);
        for (const name of ["constructor", "toString", "__proto__"]) {
            // as JSON gives it: an own key, whatever its name
            const values = JSON.parse(`{"${name}":1}`);
            const result = engine.run("hover-at-value", { values });
            expect(!result.ok && result.error).toMatchObject({
                code: "not_found",
                path: `/values/${name}`,
            });
            expect(engine.can("hover-at-value", { values })).toBe(false);
        }
        expect(engine.get("hover")).toBeNull();
    });

    it("places a band axis' hover by band place", () => {
        const data = createChartData();
        const document: ChartDocument = {
            version: 1,
            axes: [
                {
                    id: "c",
                    dimension: "x",
                    scale: "band",
                    categories: ["a", "b", "c", "d"],
                },
                { id: "v", dimension: "y", scale: "linear" },
            ],
            series: [{ id: "m", kind: "bar", xAxisId: "c", yAxisId: "v" }],
        };
        const model = createChartModel(document, {
            extentOf: dataExtentOf(data),
        });
        data.set("m", { x: [0, 1, 2, 3], y: [1, 2, 3, 4] });
        for (const direction of ["ltr", "rtl"] as const) {
            const engine = createChartEngine({ model, data });
            engine.adapter.setLayout({ direction });
            engine.run("measure", { width: 400, height: 200 });
            engine.run("hover-at-value", { values: { c: 2.5, v: 0.5 } });
            // the middle of the third band, a value inside its bar
            expect(engine.get("hover")?.target?.index).toBe(2);
            expect(engine.get("hover-values")?.c).toBeCloseTo(2.5, 6);
        }
    });
});

describe("the sync recipe: subscribe and run, no shared layout", () => {
    it("shares the crosshair by value between charts of different sizes", () => {
        const a = chart({ width: 1000, height: 400 }, WIDE);
        const b = chart({ width: 600, height: 200 }, NARROW);
        const stop = sync([a, b], "x");
        a.engine.run("hover-at", { x: 520, y: 190 });
        const target = a.engine.get("hover")?.target;
        const mirrored = b.engine.get("hover");
        // not the same pixel: the same time
        expect(mirrored?.x).not.toBeCloseTo(520, 0);
        expect(b.engine.get("hover-values")?.x).toBeCloseTo(
            a.engine.get("hover-values")?.x ?? Number.NaN,
            3,
        );
        expect(mirrored?.target?.x).toBe(target?.x);
        // and back: the other chart leads
        b.engine.run("hover-at", { x: 300, y: 50 });
        expect(a.engine.get("hover")?.target?.x).toBe(
            b.engine.get("hover")?.target?.x,
        );
        a.engine.run("clear-hover");
        expect(b.engine.get("hover")).toBeNull();
        stop();
        a.engine.run("hover-at", { x: 520, y: 190 });
        expect(b.engine.get("hover")).toBeNull();
    });

    it("shares the zoom by value, a transient step staying transient", () => {
        const a = chart({ width: 1000, height: 400 }, WIDE);
        const b = chart({ width: 600, height: 200 }, NARROW);
        sync([a, b], "x");
        const seen: boolean[] = [];
        b.model.subscribe((event) => seen.push(event.transient));
        a.model.run(
            "viewport.zoom",
            { axisId: "x", domain: [100_000, 300_000] },
            { transient: true },
        );
        a.model.run("viewport.zoom", {
            axisId: "x",
            domain: [200_000, 400_000],
        });
        expect(seen).toEqual([true, false]);
        expect(b.model.get("viewport").x).toEqual([200_000, 400_000]);
        expect(b.engine.get("view").axisBy.x?.domain).toEqual([
            200_000, 400_000,
        ]);
        b.model.run("viewport.reset", { axisId: "x" });
        expect(a.model.get("viewport")).toEqual({});
    });
});

describe("a hover placed by values keeps its values", () => {
    /** An attached engine on the fixture, 1000 × 400, with frames the test runs. */
    function attached() {
        const { model, data } = createFixture();
        const fake = createFakeHost();
        const engine = createChartEngine({ model, data, host: fake.host });
        engine.adapter.setLayout({ insets: WIDE });
        engine.adapter.attach(fakeElement());
        return { model, data, engine, fake };
    }
    const pixelOfX = (engine: ChartEngine, value: number) => {
        const scale = engine.get("view").axisBy.x?.scale;
        if (!scale || scale.kind === "band") throw new Error("no scale");
        return scale.map(value);
    };

    it("finds the pixel of the same values after a zoom", () => {
        const { model, engine, fake } = attached();
        engine.run("hover-at-value", { values: { x: 500_000 } });
        expect(engine.get("hover")?.target?.x).toBe(500_000);
        model.run("viewport.zoom", { axisId: "x", domain: [400_000, 800_000] });
        fake.frame();
        const hover = engine.get("hover");
        expect(hover?.x).toBeCloseTo(pixelOfX(engine, 500_000), 6);
        expect(hover?.target?.x).toBe(500_000);
        expect(engine.get("hover-values")?.x).toBeCloseTo(500_000, 3);
        // out of view: no hover; back in view: the same values again
        model.run("viewport.zoom", { axisId: "x", domain: [600_000, 800_000] });
        fake.frame();
        expect(engine.get("hover")).toBeNull();
        model.run("viewport.reset", { axisId: "x" });
        fake.frame();
        expect(engine.get("hover")?.target?.x).toBe(500_000);
    });

    it("finds the pixel again after a resize", () => {
        const { engine, fake } = attached();
        engine.run("hover-at-value", { values: { x: 250_000 } });
        fake.resize({ width: 600, height: 300 });
        fake.frame();
        expect(engine.get("hover")?.x).toBeCloseTo(
            pixelOfX(engine, 250_000),
            6,
        );
        expect(engine.get("hover")?.target?.x).toBe(250_000);
    });

    it("a hover by pixel or clear-hover forgets the values", () => {
        const { model, engine, fake } = attached();
        engine.run("hover-at-value", { values: { x: 500_000 } });
        engine.run("hover-at", { x: 300, y: 200 });
        model.run("viewport.zoom", { axisId: "x", domain: [400_000, 800_000] });
        fake.frame();
        // the pixel stays the pixel: the value under it changed
        expect(engine.get("hover")?.x).toBe(300);
        engine.run("hover-at-value", { values: { x: 500_000 } });
        engine.run("clear-hover");
        model.run("viewport.reset", { axisId: "x" });
        fake.frame();
        expect(engine.get("hover")).toBeNull();
    });
});
