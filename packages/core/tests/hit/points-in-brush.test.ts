// Selecting with the brush is the app's choice (Issue #11): `pointsInBrush` answers what a brush
// holds, and `selection.set` selects it.
import { describe, expect, it } from "vitest";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { dataExtentOf } from "../../src/data/data-extent-of.ts";
import { pointsInBrush } from "../../src/hit/points-in-brush.ts";
import type { ChartDocument } from "../../src/model/chart-types.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";

const DOCUMENT: ChartDocument = {
    version: 1,
    axes: [
        { id: "x", dimension: "x", scale: "linear" },
        { id: "y", dimension: "y", scale: "linear" },
        { id: "y2", dimension: "y", scale: "linear" },
        { id: "c", dimension: "x", scale: "band", categories: ["a", "b", "c"] },
    ],
    series: [
        { id: "line", kind: "line", xAxisId: "x", yAxisId: "y" },
        { id: "cloud", kind: "scatter", xAxisId: "x", yAxisId: "y" },
        { id: "other", kind: "line", xAxisId: "x", yAxisId: "y2" },
        { id: "bars", kind: "bar", xAxisId: "c", yAxisId: "y2" },
    ],
};

function setup() {
    const data = createChartData();
    const model = createChartModel(DOCUMENT, { extentOf: dataExtentOf(data) });
    data.set("line", { x: [0, 1, 2, 3, 4, 5], y: [0, 10, null, 30, 40, 50] });
    data.set(
        "cloud",
        { x: [5, 1, 3, 2, 4], y: [50, 10, 30, 99, 40] },
        { sorted: false },
    );
    data.set("other", { x: [0, 1, 2, 3], y: [1, 2, 3, 4] });
    data.set("bars", { x: [0, 1, 2], y: [5, 6, 7] });
    const inside = () =>
        pointsInBrush(model.get("chart-state"), data).map(
            (point) => `${point.seriesId}:${point.index}`,
        );
    return { data, model, inside };
}

describe("pointsInBrush", () => {
    it("is empty with no brush", () => {
        expect(setup().inside()).toEqual([]);
    });

    it("a range on an x axis: every series on it, by x, gaps left out", () => {
        const { model, inside } = setup();
        model.run("brush.set", { ranges: [{ axisId: "x", range: [1, 3] }] });
        expect(inside()).toEqual([
            "line:1",
            "line:3",
            "cloud:1",
            "cloud:2",
            "cloud:3",
            "other:1",
            "other:2",
            "other:3",
        ]);
    });

    it("a rectangle: inside both ranges, and only the series on both axes' ranges", () => {
        const { model, inside } = setup();
        model.run("brush.set", {
            ranges: [
                { axisId: "x", range: [1, 4] },
                { axisId: "y", range: [20, 45] },
            ],
        });
        // `other` is on y2, which the brush has no range on: it counts by x alone
        expect(inside()).toEqual([
            "line:3",
            "line:4",
            "cloud:2",
            "cloud:4",
            "other:1",
            "other:2",
            "other:3",
        ]);
    });

    it("a band axis counts a point at its band's middle", () => {
        const { model, inside } = setup();
        model.run("brush.set", { ranges: [{ axisId: "c", range: [1, 2.4] }] });
        expect(inside()).toEqual(["bars:1"]);
    });

    it("leaves hidden series out, and stops at the limit", () => {
        const { model, data, inside } = setup();
        model.run("brush.set", { ranges: [{ axisId: "x", range: [0, 5] }] });
        model.run("series.hide", { seriesId: "cloud" });
        expect(inside().some((point) => point.startsWith("cloud"))).toBe(false);
        expect(
            pointsInBrush(model.get("chart-state"), data, undefined, {
                limit: 3,
            }),
        ).toHaveLength(3);
    });

    it("is what the app selects with", () => {
        const { model, data } = setup();
        model.run("brush.set", {
            ranges: [
                { axisId: "x", range: [1, 4] },
                { axisId: "y", range: [20, 45] },
            ],
        });
        const state = model.get("chart-state");
        const points = pointsInBrush(state, data).filter(
            (point) => point.seriesId !== "other",
        );
        expect(model.run("selection.set", { points }).ok).toBe(true);
        expect(model.get("selection")).toHaveLength(4);
        // and it takes any brush, not only the state's
        expect(
            pointsInBrush(state, data, {
                ranges: [{ axisId: "y2", range: [6.5, 10] }],
            }),
        ).toEqual([{ seriesId: "bars", index: 2 }]);
    });
    it("a point on a band axis is in its category's band, a bar in the band of its index", () => {
        const document: ChartDocument = {
            version: 1,
            axes: [
                {
                    id: "c",
                    dimension: "x",
                    scale: "band",
                    categories: ["a", "b", "c"],
                },
                { id: "y", dimension: "y", scale: "linear" },
                {
                    id: "g",
                    dimension: "y",
                    scale: "band",
                    categories: ["low", "high"],
                },
            ],
            series: [
                // several points per category: a point's index is not its category's
                { id: "strip", kind: "scatter", xAxisId: "c", yAxisId: "y" },
                { id: "line", kind: "line", xAxisId: "c", yAxisId: "y" },
                { id: "grid", kind: "scatter", xAxisId: "c", yAxisId: "g" },
                { id: "bars", kind: "bar", xAxisId: "c", yAxisId: "y" },
            ],
        };
        const data = createChartData();
        const model = createChartModel(document, {
            extentOf: dataExtentOf(data),
        });
        data.set(
            "strip",
            { x: [0, 0, 1, 1, 2, 2], y: [1, 2, 3, 4, 5, 6] },
            { sorted: false },
        );
        data.set("line", { x: [1, 2], y: [7, 8] });
        data.set(
            "grid",
            { x: [2, 1, 0, 1], y: [1, 1, 0, 0] },
            { sorted: false },
        );
        data.set("bars", { x: [0, 1, 2], y: [5, 6, 7] });
        const inside = () =>
            pointsInBrush(model.get("chart-state"), data).map(
                (point) => `${point.seriesId}:${point.index}`,
            );
        // the band of "b"
        model.run("brush.set", { ranges: [{ axisId: "c", range: [1, 2] }] });
        expect(inside()).toEqual([
            "strip:2",
            "strip:3",
            "line:0",
            "grid:1",
            "grid:3",
            "bars:1",
        ]);
        // and the band of "high" on the category y axis
        model.run("brush.set", {
            ranges: [
                { axisId: "c", range: [1, 2] },
                { axisId: "g", range: [1, 2] },
            ],
        });
        expect(inside()).toEqual([
            "strip:2",
            "strip:3",
            "line:0",
            "grid:1",
            "bars:1",
        ]);
    });
});
