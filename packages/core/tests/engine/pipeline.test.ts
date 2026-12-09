import { describe, expect, it } from "vitest";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { dataExtentOf } from "../../src/data/data-extent-of.ts";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import { isBufferView } from "../../src/marks/create-buffer-view.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";
import { createFixture } from "../fixtures/chart.ts";
import { createFakeHost, fakeElement, input } from "../fixtures/fake-host.ts";
import { drag, shapesChart, wheel } from "../fixtures/shapes-chart.ts";

const INSETS = { top: 10, bottom: 30, start: 50, end: 10 };

describe("the render pipeline: a viewport step runs no layout", () => {
    it("the cartesian series keep their buffers through a wheel zoom and a drag pan", () => {
        const { model, data } = createFixture();
        const fake = createFakeHost();
        const engine = createChartEngine({ model, data, host: fake.host });
        engine.adapter.setLayout({ insets: INSETS });
        const element = fakeElement();
        engine.adapter.attach(element);
        const before = engine.get("view");
        const runs = engine.get("view-stats").layoutRuns;
        expect(runs).toBe(3);
        expect(before.series[0]?.buffers.runs[0]?.kind).toBe("polyline");
        wheel(engine, element, fake);
        drag(element, fake);
        const after = engine.get("view");
        expect(after.axisBy.x?.domain).not.toEqual(before.axisBy.x?.domain);
        expect(engine.get("view-stats").layoutRuns).toBe(runs);
        after.series.forEach((series, i) => {
            expect(series.buffers).toBe(before.series[i]?.buffers);
            expect(series.transform).not.toBe(before.series[i]?.transform);
        });
        // the buffers are the data store's own arrays, drawn through the axes
        const a = after.series[0];
        const run = a?.buffers.runs[0];
        expect(run?.kind === "polyline" && run.xs).toBe(data.get("a")?.x);
        const xScale = after.axisBy.x?.scale;
        if (!xScale || xScale.kind === "band") throw new Error("no x scale");
        expect(a?.transform.x.map(500_000)).toBeCloseTo(xScale.map(500_000));
    });

    it("stacked areas keep their layers and their buffers through a zoom and a pan", () => {
        const data = createChartData();
        const model = createChartModel(
            {
                version: 1,
                axes: [
                    { id: "x", dimension: "x", scale: "time" },
                    { id: "y", dimension: "y", scale: "linear" },
                ],
                series: ["a", "b", "c"].map((id) => ({
                    id,
                    kind: "area" as const,
                    xAxisId: "x",
                    yAxisId: "y",
                    stack: "all",
                    curve: "monotone" as const,
                })),
            },
            { extentOf: dataExtentOf(data) },
        );
        const x = new Float64Array(1000).map((_, i) => i * 1000);
        for (const id of ["a", "b", "c"]) {
            data.set(id, {
                x,
                y: new Float64Array(1000).map((_, i) => 5 + Math.sin(i / 20)),
            });
        }
        const fake = createFakeHost();
        const engine = createChartEngine({ model, data, host: fake.host });
        engine.adapter.setLayout({ insets: INSETS });
        const element = fakeElement();
        engine.adapter.attach(element);
        const before = engine.get("view");
        // one layout per series: its layer's columns as buffers
        const runs = engine.get("view-stats").layoutRuns;
        expect(runs).toBe(3);
        const layers = before.series.map((series) => series.stack);
        expect(layers.every((layer) => layer !== undefined)).toBe(true);
        wheel(engine, element, fake);
        drag(element, fake);
        const after = engine.get("view");
        expect(after.axisBy.x?.domain).not.toEqual(before.axisBy.x?.domain);
        expect(engine.get("view-stats").layoutRuns).toBe(runs);
        after.series.forEach((series, i) => {
            // the same layer (the stack was not made again: no value read), the same buffers
            expect(series.stack).toBe(layers[i]);
            expect(series.buffers).toBe(before.series[i]?.buffers);
            expect(series.transform).not.toBe(before.series[i]?.transform);
            const run = series.buffers.runs[0];
            expect(run?.kind === "polyline" && run.ys).toBe(series.stack?.y1);
            expect(run?.kind === "polyline" && run.base).toBe(series.stack?.y0);
        });
        // reading the zoomed geometry (the SVG's path) runs no layout either
        expect(after.series[2]?.path).not.toBe(before.series[2]?.path);
        expect(engine.get("view-stats").layoutRuns).toBe(runs);
    });

    it("bars keep their rectangles through a zoom and a pan of their band axis", () => {
        const data = createChartData();
        const model = createChartModel(
            {
                version: 1,
                axes: [
                    {
                        id: "x",
                        dimension: "x",
                        scale: "band",
                        categories: Array.from(
                            { length: 40 },
                            (_, i) => `c${i}`,
                        ),
                        barMode: "stacked",
                    },
                    { id: "y", dimension: "y", scale: "linear" },
                ],
                series: ["a", "b"].map((id) => ({
                    id,
                    kind: "bar" as const,
                    xAxisId: "x",
                    yAxisId: "y",
                })),
            },
            { extentOf: dataExtentOf(data) },
        );
        const x = new Float64Array(40).map((_, i) => i);
        for (const id of ["a", "b"]) {
            data.set(id, { x, y: new Float64Array(40).map((_, i) => 1 + i) });
        }
        const fake = createFakeHost();
        const engine = createChartEngine({ model, data, host: fake.host });
        engine.adapter.setLayout({ insets: INSETS });
        const element = fakeElement();
        engine.adapter.attach(element);
        const before = engine.get("view");
        const buffers = before.series.map((series) => series.buffers);
        const runs = engine.get("view-stats").layoutRuns;
        expect(runs).toBe(2);
        wheel(engine, element, fake);
        drag(element, fake);
        const after = engine.get("view");
        expect(after.axisBy.x?.zoomed).toBe(true);
        expect(after.axisBy.x?.domain).not.toEqual(before.axisBy.x?.domain);
        after.series.forEach((series, i) => {
            expect(series.buffers).toBe(buffers[i]);
            expect(series.transform).not.toBe(before.series[i]?.transform);
            expect(series.bars).not.toBe(before.series[i]?.bars);
            expect(series.bars).toHaveLength(40);
        });
        expect(engine.get("view-stats").layoutRuns).toBe(runs);
    });

    it("a buffer layout runs once, and its view follows the viewport by transform", () => {
        const { engine, fake, element, calls } = shapesChart();
        const first = engine.get("view").layout;
        if (!first || !isBufferView(first))
            throw new Error("not a buffer view");
        expect(calls.buffers).toBe(1);
        const runs = engine.get("view-stats").layoutRuns;
        wheel(engine, element, fake);
        drag(element, fake);
        const last = engine.get("view").layout;
        if (!last || !isBufferView(last)) throw new Error("not a buffer view");
        expect(calls.buffers).toBe(1);
        expect(engine.get("view-stats").layoutRuns).toBe(runs);
        expect(last).not.toBe(first);
        expect(last.buffers).toBe(first.buffers);
        expect(last.index).toBe(first.index);
        expect(last.transform.x.k).toBeGreaterThan(first.transform.x.k);
        // a resize is a new layout
        fake.resize({ width: 800, height: 300 });
        engine.get("view");
        expect(calls.buffers).toBe(2);
    });

    it("makes only the hovered and focused marks as objects", () => {
        const { engine, model, element, fake } = shapesChart();
        const view = engine.get("view").layout;
        if (!view || !isBufferView(view)) throw new Error("not a buffer view");
        const rect = view.markOf({ seriesId: "s", index: 1 });
        if (rect?.shape.type !== "rect") throw new Error("no rect");
        const made = view.materialized();
        element.dispatchEvent(
            input("pointermove", {
                clientX: rect.shape.x + rect.shape.width / 3,
                clientY: rect.shape.y + rect.shape.height / 3,
            }),
        );
        fake.frame();
        expect(engine.get("hover")?.target).toMatchObject({
            seriesId: "s",
            index: 1,
        });
        element.dispatchEvent(new Event("focus"));
        expect(model.run("point.focus", { seriesId: "s", index: 6 }).ok).toBe(
            true,
        );
        fake.frame();
        const used = view.materialized() - made;
        expect(used).toBeGreaterThan(0);
        expect(used).toBeLessThanOrEqual(4);
        expect(used).toBeLessThan(view.buffers.count);
        // all of them only when asked
        expect(view.marks).toHaveLength(view.buffers.count);
        expect(view.materialized() - made - used).toBe(view.buffers.count);
    });
});
