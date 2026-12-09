// The rules every root shares (Epic #43): the model it creates with its seeds, the engine it
// creates over it, the controlled values and what a commit changed.
import { describe, expect, it } from "vitest";
import { chartRoot } from "../../src/engine/chart-root.ts";
import type { CommandEvent } from "../../src/model/create-chart-model.ts";
import { createFixture, DOCUMENT } from "../fixtures/chart.ts";
import { createFakeHost } from "../fixtures/fake-host.ts";

const INSETS = { top: 0, bottom: 0, start: 0, end: 0 };

describe("chartRoot.createModel", () => {
    it("seeds the uncontrolled values before anything listens", () => {
        const { data } = createFixture();
        const model = chartRoot.createModel(DOCUMENT, {
            data,
            defaults: {
                viewport: { x: [1000, 5000] },
                hiddenSeries: ["b"],
                selection: [{ seriesId: "a", index: 2 }],
                brush: { ranges: [{ axisId: "x", range: [3000, 2000] }] },
            },
        });
        expect(model.get("viewport")).toEqual({ x: [1000, 5000] });
        expect(model.get("chart-state").series.map((s) => s.hidden)).toEqual([
            false,
            true,
            false,
        ]);
        expect(model.get("selection")).toEqual([{ seriesId: "a", index: 2 }]);
        expect(model.get("brush")?.ranges[0]?.range).toEqual([2000, 3000]);
    });

    it("takes an axis' full domain from the data", () => {
        const { data } = createFixture();
        const model = chartRoot.createModel(DOCUMENT, { data });
        expect(model.get("axis-extent-by", { axisId: "x" })).toEqual([
            0, 999000,
        ]);
    });
});

describe("chartRoot.createEngine", () => {
    it("is laid out and measured at the initial size", () => {
        const { model, data } = createFixture();
        const engine = chartRoot.createEngine({
            model,
            data,
            host: createFakeHost().host,
            insets: { top: 10, bottom: 20, start: 30, end: 40 },
            direction: "ltr",
            initialSize: { width: 500, height: 300 },
        });
        expect(engine.get("view").plot).toEqual({
            x: 30,
            y: 10,
            width: 430,
            height: 270,
        });
    });

    it("starts at the size of the engine it replaces, hovered where it was over the same model", () => {
        const { model, data } = createFixture();
        const host = createFakeHost().host;
        const first = chartRoot.createEngine({
            model,
            data,
            host,
            insets: INSETS,
            direction: "ltr",
            initialSize: { width: 800, height: 200 },
        });
        first.run("hover-at", { x: 400, y: 100 });
        const next = chartRoot.createEngine({
            model,
            data,
            host,
            insets: INSETS,
            direction: "ltr",
            initialSize: { width: 10, height: 10 },
            previous: { engine: first, model },
        });
        expect(next.get("view").width).toBe(800);
        expect(next.get("hover")?.x).toBe(400);
        const other = createFixture().model;
        const fresh = chartRoot.createEngine({
            model: other,
            data,
            host,
            insets: INSETS,
            direction: "ltr",
            previous: { engine: first, model },
        });
        expect(fresh.get("hover")).toBeNull();
    });
});

describe("chartRoot.apply and chartRoot.changes", () => {
    it("runs a command only for a value that differs from the model's", () => {
        const { model } = createFixture();
        const events: CommandEvent[] = [];
        model.subscribe((event) => events.push(event));
        chartRoot.apply(model, { viewport: { x: [0, 10000] } });
        chartRoot.apply(model, { viewport: { x: [0, 10000] } });
        chartRoot.apply(model, { hiddenSeries: [] });
        chartRoot.apply(model, { brush: null, focusedPoint: null });
        expect(events).toHaveLength(1);
        chartRoot.apply(model, { viewport: {} });
        expect(model.get("viewport")).toEqual({});
        chartRoot.apply(model, { focusedPoint: { seriesId: "a", index: 3 } });
        expect(model.get("focused-point")).toEqual({ seriesId: "a", index: 3 });
    });

    it("says what a commit changed, and nothing else", () => {
        const { model } = createFixture();
        const seen: ReturnType<typeof chartRoot.changes>[] = [];
        model.subscribe((event) => seen.push(chartRoot.changes(event, model)));
        model.run("series.hide", { seriesId: "b" });
        model.run("point.focus", { seriesId: "a", index: 1 });
        model.run("brush.set", { ranges: [{ axisId: "x", range: [0, 5] }] });
        expect(Object.keys(seen[0] ?? {})).toEqual(["hiddenSeries"]);
        expect(seen[0]?.hiddenSeries).toEqual(["b"]);
        expect(Object.keys(seen[1] ?? {}).sort()).toEqual([
            "focus",
            "focusedPoint",
        ]);
        expect(seen[1]?.focus).toEqual({
            level: "point",
            seriesId: "a",
            index: 1,
        });
        expect(Object.keys(seen[2] ?? {})).toEqual(["brush"]);
    });
});

describe("chartRoot.insets and chartRoot.initialSize", () => {
    it("keeps room for the default axes of a chart made from rows", () => {
        expect(chartRoot.insets(undefined, false)).toEqual(INSETS);
        expect(chartRoot.insets({ top: 2 }, true)).toEqual({
            top: 2,
            end: 16,
            bottom: 28,
            start: 48,
        });
    });

    it("takes a size in pixels, or a width and an aspect", () => {
        expect(chartRoot.initialSize({ width: 400, height: 200 })).toEqual({
            width: 400,
            height: 200,
        });
        expect(chartRoot.initialSize({ width: 400, aspect: 2 })).toEqual({
            width: 400,
            height: 200,
        });
        expect(
            chartRoot.initialSize({ width: "100%", height: 200 }),
        ).toBeUndefined();
        expect(
            chartRoot.initialSize({
                initialSize: { width: 1, height: 2 },
                width: 400,
                height: 200,
            }),
        ).toEqual({ width: 1, height: 2 });
    });
});
