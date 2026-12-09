// Every series at the hover's place (Issue #17): the data of a tooltip that lists all the
// series at one x, beside the nearest point the hover already names.
import { describe, expect, it } from "vitest";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { dataExtentOf } from "../../src/data/data-extent-of.ts";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import type { ChartDocument } from "../../src/model/chart-types.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";
import { createFixture } from "../fixtures/chart.ts";

const INSETS = { top: 10, bottom: 30, start: 50, end: 10 };

function lines() {
    const { model, data } = createFixture();
    const engine = createChartEngine({ model, data });
    engine.adapter.setLayout({ insets: INSETS });
    engine.run("measure", { width: 1000, height: 400 });
    return { model, data, engine };
}

function bars(orientation?: "horizontal") {
    const horizontal = orientation === "horizontal";
    const document: ChartDocument = {
        version: 1,
        axes: [
            {
                id: "month",
                dimension: horizontal ? "y" : "x",
                scale: "band",
                categories: ["jan", "feb", "mar"],
            },
            {
                id: "amount",
                dimension: horizontal ? "x" : "y",
                scale: "linear",
            },
        ],
        series: ["p", "q"].map((id) => ({
            id,
            kind: "bar" as const,
            xAxisId: horizontal ? "amount" : "month",
            yAxisId: horizontal ? "month" : "amount",
        })),
    };
    const data = createChartData();
    const model = createChartModel(document, { extentOf: dataExtentOf(data) });
    const places = new Float64Array([0, 1, 2]);
    const p = new Float64Array([3, 5, 2]);
    const q = new Float64Array([1, Number.NaN, 6]);
    // a horizontal bar's values are its x: not in order, so the store is told
    const options = { sorted: !horizontal };
    data.set(
        "p",
        horizontal ? { x: p, y: places } : { x: places, y: p },
        options,
    );
    data.set(
        "q",
        horizontal ? { x: q, y: places } : { x: places, y: q },
        options,
    );
    const engine = createChartEngine({ model, data });
    engine.run("measure", { width: 600, height: 300 });
    return { model, data, engine };
}

describe("hover-points", () => {
    it("is empty with no hover, and the same array while nothing changes", () => {
        const { model, engine } = lines();
        expect(engine.get("hover-points")).toEqual([]);
        engine.run("hover-at", { x: 520, y: 190 });
        const points = engine.get("hover-points");
        expect(engine.get("hover-points")).toBe(points);
        // a commit that moves no point keeps it
        model.run("selection.set", { points: [{ seriesId: "a", index: 1 }] });
        expect(engine.get("hover-points")).toBe(points);
        engine.run("hover-at", { x: 620, y: 190 });
        expect(engine.get("hover-points")).not.toBe(points);
    });

    it("gives every visible series' point at the hovered point's x, in series order", () => {
        const { model, engine } = lines();
        engine.run("hover-at", { x: 520, y: 190 });
        const target = engine.get("hover")?.target;
        const points = engine.get("hover-points");
        expect(points.map((point) => point.seriesId)).toEqual(["a", "b", "c"]);
        // one x for all: the series share their x values
        expect(new Set(points.map((point) => point.index)).size).toBe(1);
        expect(new Set(points.map((point) => point.px)).size).toBe(1);
        expect(
            points.find((point) => point.seriesId === target?.seriesId),
        ).toBe(target);
        // each on its own axis: `b` is measured on y2
        const view = engine.get("view");
        const b = points.find((point) => point.seriesId === "b");
        const y2 = view.axisBy.y2?.scale;
        if (!b || !y2 || y2.kind === "band") throw new Error("no b");
        expect(b.py).toBeCloseTo(y2.map(b.y), 6);
        model.run("series.hide", { seriesId: "c" });
        engine.run("hover-at", { x: 521, y: 190 });
        expect(
            engine.get("hover-points").map((point) => point.seriesId),
        ).toEqual(["a", "b"]);
    });

    it("leaves out a series whose points do not reach the place", () => {
        const { data, engine } = lines();
        // `c` covers only the first tenth of x now: past it, it has no point
        data.set("c", {
            x: new Float64Array(100).map((_, i) => i * 1000),
            y: new Float64Array(100).fill(5),
        });
        engine.run("hover-at", { x: 520, y: 190 });
        expect(
            engine.get("hover-points").map((point) => point.seriesId),
        ).toEqual(["a", "b"]);
        // inside its extent it answers again
        engine.run("hover-at", { x: 80, y: 190 });
        expect(
            engine.get("hover-points").map((point) => point.seriesId),
        ).toEqual(["a", "b", "c"]);
    });

    it("gives the bars of the hovered band, and none for a category without a value", () => {
        const { engine } = bars();
        const view = engine.get("view");
        const first = view.series[0]?.bars[0];
        const second = view.series[0]?.bars[1];
        if (!first || !second) throw new Error("no bars");
        engine.run("hover-at", {
            x: first.x + first.width / 2,
            y: first.y + first.height / 2,
        });
        expect(
            engine
                .get("hover-points")
                .map((point) => [point.seriesId, point.index]),
        ).toEqual([
            ["p", 0],
            ["q", 0],
        ]);
        engine.run("hover-at", {
            x: second.x + second.width / 2,
            y: second.y + second.height / 2,
        });
        expect(
            engine
                .get("hover-points")
                .map((point) => [point.seriesId, point.index]),
        ).toEqual([["p", 1]]);
    });

    it("reads a horizontal bar chart along y", () => {
        const { engine } = bars("horizontal");
        const bar = engine.get("view").series[1]?.bars[1];
        if (!bar) throw new Error("no bar");
        expect(bar.index).toBe(2);
        engine.run("hover-at", {
            x: bar.x + bar.width / 2,
            y: bar.y + bar.height / 2,
        });
        const points = engine.get("hover-points");
        expect(points.map((point) => [point.seriesId, point.index])).toEqual([
            ["p", 2],
            ["q", 2],
        ]);
        expect(points[0]?.py).not.toBe(points[1]?.py);
    });

    it("hovers horizontal stacked bars on every edge: between bars, and between the layers of one", () => {
        const { model, engine } = bars("horizontal");
        model.run("axis.set", { axisId: "month", barMode: "stacked" });
        const view = engine.get("view");
        for (const series of view.series) {
            for (const bar of series.bars) {
                const edges = [
                    [bar.x, bar.y],
                    [bar.x + bar.width, bar.y + bar.height],
                    [bar.x + bar.width / 2, bar.y],
                    [bar.x + bar.width / 2, bar.y + bar.height],
                    [bar.x + bar.width, bar.y + bar.height / 2],
                ] as const;
                for (const [x, y] of edges) {
                    engine.run("hover-at", { x, y });
                    expect(engine.get("hover")?.target?.index).toBe(bar.index);
                    expect(
                        engine.get("hover-points").map((point) => point.index),
                    ).toContain(bar.index);
                }
            }
        }
    });
});
