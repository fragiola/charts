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

    it("brings controlled annotations in one batch, and seeds a model it creates", () => {
        const { model, data } = createFixture();
        const events: CommandEvent[] = [];
        model.subscribe((event) => events.push(event));
        const target = {
            id: "target",
            kind: "line",
            axisId: "y",
            value: 5,
        } as const;
        chartRoot.apply(model, { annotations: [target] });
        chartRoot.apply(model, { annotations: [{ ...target }] });
        expect(events.map((event) => event.command)).toEqual(["batch"]);
        expect(model.get("annotations")).toEqual([target]);
        chartRoot.apply(model, { annotations: [] });
        expect(model.get("annotations")).toEqual([]);
        const seeded = chartRoot.createModel(model.get("chart-json"), {
            data,
            defaults: { annotations: [target] },
        });
        expect(seeded.get("annotations")).toEqual([target]);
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

describe("chartRoot.next", () => {
    const host = createFakeHost().host;
    const made = () => ({ host, initialSize: { width: 400, height: 200 } });

    it("keeps what it holds while the input says the same", () => {
        const first = chartRoot.next({ document: DOCUMENT, made }, undefined);
        expect(first.fromRows).toBe(false);
        expect(first.names?.axes).toEqual(new Set(["x", "y", "y2"]));
        expect(first.chart.engine.get("view").width).toBe(400);
        // the same object again: the same held chart
        expect(chartRoot.next({ document: DOCUMENT, made }, first)).toBe(first);
        // another object with the same content: the same chart
        const copy = structuredClone(DOCUMENT);
        const same = chartRoot.next({ document: copy, made }, first);
        expect(same.chart).toBe(first.chart);
        expect(chartRoot.next({ document: copy, made }, same)).toBe(same);
        // another content: another chart
        const other = chartRoot.next(
            { document: { ...DOCUMENT, series: [] }, made },
            same,
        );
        expect(other.chart.model).not.toBe(first.chart.model);
        // the store a chart given none keeps
        expect(other.chart.data).toBe(first.chart.data);
    });

    it("makes another engine over the same model for other gesture options", () => {
        const first = chartRoot.next({ document: DOCUMENT, made }, undefined);
        const next = chartRoot.next(
            { document: DOCUMENT, dragAction: "brush", made },
            first,
        );
        expect(next.chart.model).toBe(first.chart.model);
        expect(next.chart.engine).not.toBe(first.chart.engine);
        expect(next.chart.engine.get("view").width).toBe(400);
        const brushes = chartRoot.next(
            {
                document: DOCUMENT,
                dragAction: "brush",
                brushAxisIds: ["x"],
                made,
            },
            next,
        );
        // the same axes in a new array: the same engine
        expect(
            chartRoot.next(
                {
                    document: DOCUMENT,
                    dragAction: "brush",
                    brushAxisIds: ["x"],
                    made,
                },
                brushes,
            ).chart,
        ).toBe(brushes.chart);
    });

    it("reads what a model and an engine are made with only when it makes them", () => {
        let reads = 0;
        const counted = () => {
            reads += 1;
            return {
                ...made(),
                defaults: { hiddenSeries: ["b"] },
            };
        };
        const first = chartRoot.next(
            { document: DOCUMENT, made: counted },
            undefined,
        );
        chartRoot.next({ document: DOCUMENT, made: counted }, first);
        expect(reads).toBe(1);
        expect(
            first.chart.model
                .get("chart-state")
                .series.filter((entry) => entry.hidden)
                .map((entry) => entry.id),
        ).toEqual(["b"]);
    });

    it("draws rows, keeping the store while only values change", () => {
        const series = [{ kind: "line" as const, x: "t", y: "v" }];
        const first = chartRoot.next(
            {
                document: undefined,
                rows: [
                    { t: 1, v: 2 },
                    { t: 2, v: 3 },
                ],
                series,
                made,
            },
            undefined,
        );
        expect(first.fromRows).toBe(true);
        expect(first.insets).toEqual({
            top: 8,
            end: 16,
            bottom: 28,
            start: 48,
        });
        expect(first.issues).toEqual([]);
        expect(first.names?.fields?.size).toBe(1);
        const values = chartRoot.next(
            {
                document: undefined,
                rows: [
                    { t: 1, v: 5 },
                    { t: 2, v: 3 },
                ],
                series,
                made,
            },
            first,
        );
        expect(values.chart).toBe(first.chart);
        expect(values.source).not.toBe(first.source);
        expect(values.insets).toBe(first.insets);
        const wrong = chartRoot.next(
            {
                document: undefined,
                rows: [{ t: 1, v: 5 }],
                series: [{ kind: "line", x: "t", y: "nope" }],
                made,
            },
            values,
        );
        expect(wrong.issues.length).toBeGreaterThan(0);
    });

    it("takes a model the app gives as it is, with no names", () => {
        const { model, data } = createFixture();
        const held = chartRoot.next(
            { document: undefined, model, data, made },
            undefined,
        );
        expect(held.chart.model).toBe(model);
        expect(held.chart.data).toBe(data);
        expect(held.names).toBeNull();
    });
});
