import { describe, expect, it } from "vitest";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import { chartSummary } from "../../src/keyboard/chart-summary.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";

const f = (...values: number[]) => Float64Array.from(values);

function chart() {
    const data = createChartData();
    data.set("a", { x: f(1, 2, 3), y: f(10, 30, 20) });
    data.set("b", { x: f(2, 3, 4, 5), y: f(-5, 0, 5, Number.NaN) });
    const model = createChartModel(
        {
            version: 1,
            axes: [
                { id: "x", dimension: "x", scale: "linear" },
                { id: "y", dimension: "y", scale: "linear" },
            ],
            series: [
                { id: "a", kind: "line", xAxisId: "x", yAxisId: "y" },
                { id: "b", kind: "bar", xAxisId: "x", yAxisId: "y" },
                { id: "c", kind: "line", xAxisId: "x", yAxisId: "y" },
            ],
        },
        { data },
    );
    return { data, model };
}

describe("chartSummary", () => {
    it("gives the series' kinds, counts and extents, and the axes' extents, as data", () => {
        const { data, model } = chart();
        const summary = chartSummary(model.get("chart-state"), data);
        expect(summary.series).toEqual([
            {
                seriesId: "a",
                kind: "line",
                xAxisId: "x",
                yAxisId: "y",
                hidden: false,
                points: 3,
                x: [1, 3],
                y: [10, 30],
            },
            {
                seriesId: "b",
                kind: "bar",
                xAxisId: "x",
                yAxisId: "y",
                hidden: false,
                points: 4,
                // a point whose value is a gap is left out of the extents, as the store does
                x: [2, 4],
                y: [-5, 5],
            },
            {
                seriesId: "c",
                kind: "line",
                xAxisId: "x",
                yAxisId: "y",
                hidden: false,
                points: 0,
                x: null,
                y: null,
            },
        ]);
        expect(summary.shown).toBe(3);
        expect(summary.points).toBe(7);
        expect(summary.kinds).toEqual(["line", "bar"]);
        expect(summary.axes).toEqual([
            { axisId: "x", dimension: "x", scale: "linear", extent: [1, 4] },
            { axisId: "y", dimension: "y", scale: "linear", extent: [-5, 30] },
        ]);
        // nothing in it is a sentence
        expect(JSON.stringify(summary)).not.toMatch(/ /);
    });

    it("leaves a hidden series out of the counts and the axes' extents, not out of the list", () => {
        const { data, model } = chart();
        model.run("series.hide", { seriesId: "b" });
        const summary = chartSummary(model.get("chart-state"), data);
        expect(summary.series[1]).toMatchObject({ hidden: true, points: 4 });
        expect(summary.shown).toBe(2);
        expect(summary.points).toBe(3);
        expect(summary.kinds).toEqual(["line"]);
        expect(summary.axes[1]?.extent).toEqual([10, 30]);
    });

    it("is the engine's `summary`: the same object until the series or the data change", () => {
        const { data, model } = chart();
        const engine = createChartEngine({ model, data });
        const first = engine.get("summary");
        expect(first.points).toBe(7);
        expect(engine.get("summary")).toBe(first);
        model.run("point.focus", { seriesId: "a", index: 0 });
        expect(engine.get("summary")).toBe(first);
        data.append("a", { x: f(4), y: f(40) });
        expect(engine.get("summary").points).toBe(8);
        model.run("series.hide", { seriesId: "a" });
        expect(engine.get("summary").shown).toBe(2);
    });
});
