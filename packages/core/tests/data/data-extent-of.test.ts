import { describe, expect, it } from "vitest";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { dataExtentOf } from "../../src/data/data-extent-of.ts";
import type { ChartDocument } from "../../src/model/chart-types.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";

const column = (...values: number[]) => new Float64Array(values);

function setup(document: ChartDocument) {
    const data = createChartData();
    const model = createChartModel(document);
    const extent = dataExtentOf(data);
    return {
        data,
        model,
        extentOf: (axisId: string) => extent(axisId, model.get("chart-state")),
    };
}

const LINE = (scale: "linear" | "log" | "time"): ChartDocument => ({
    version: 1,
    axes: [
        { id: "x", dimension: "x", scale: "linear" },
        { id: "y", dimension: "y", scale },
    ],
    series: [{ id: "a", kind: "line", xAxisId: "x", yAxisId: "y" }],
});

describe("dataExtentOf: the domains of data that has no width", () => {
    it("no data: no extent", () => {
        const { data, extentOf } = setup(LINE("linear"));
        expect(extentOf("y")).toBeUndefined();
        data.set("a", { x: column(), y: column() });
        expect(extentOf("y")).toBeUndefined();
        data.set("a", { x: column(1, 2), y: column(Number.NaN, Number.NaN) });
        expect(extentOf("y")).toBeUndefined();
        expect(extentOf("none")).toBeUndefined();
    });

    it("a single point, flat data and all-zero data get a domain around their value", () => {
        const { data, extentOf } = setup(LINE("linear"));
        data.set("a", { x: column(4), y: column(8) });
        expect(extentOf("x")).toEqual([2, 6]);
        expect(extentOf("y")).toEqual([4, 12]);
        data.set("a", { x: column(1, 2, 3), y: column(0, 0, 0) });
        expect(extentOf("y")).toEqual([0, 1]);
        data.set("a", { x: column(1, 2, 3), y: column(1e15, 1e15, 1e15) });
        expect(extentOf("y")).toEqual([5e14, 1.5e15]);
    });

    it("duplicate x values are one place on the axis", () => {
        const { data, extentOf } = setup(LINE("linear"));
        data.set("a", { x: column(1, 1, 2, 2), y: column(1, 2, 3, 4) });
        expect(extentOf("x")).toEqual([1, 2]);
    });

    it("unsorted x (a scatter) still has its whole extent", () => {
        const { data, extentOf } = setup({
            ...LINE("linear"),
            series: [{ id: "a", kind: "scatter", xAxisId: "x", yAxisId: "y" }],
        });
        expect(
            data.set(
                "a",
                { x: column(5, -3, 9, 0), y: column(1, 2, 3, 4) },
                { sorted: false },
            ).ok,
        ).toBe(true);
        expect(extentOf("x")).toEqual([-3, 9]);
    });
});

describe("dataExtentOf on a log axis", () => {
    it("leaves zero and negative values out of the extent, and never throws", () => {
        const { data, extentOf } = setup(LINE("log"));
        data.set("a", {
            x: column(1, 2, 3, 4, 5),
            y: column(-5, 0, 0.1, 100, Number.NaN),
        });
        expect(extentOf("y")).toEqual([0.1, 100]);
    });

    it("only values a log axis cannot place: no extent; one positive value: its decades", () => {
        const { data, extentOf } = setup(LINE("log"));
        data.set("a", { x: column(1, 2), y: column(0, -1) });
        expect(extentOf("y")).toBeUndefined();
        data.set("a", { x: column(1, 2), y: column(0, 50) });
        expect(extentOf("y")).toEqual([5, 500]);
    });
});

describe("dataExtentOf: the zero rule", () => {
    const chart = (
        kind: "line" | "area" | "scatter",
        scale: "linear" | "log" = "linear",
    ): ChartDocument => ({
        version: 1,
        axes: [
            { id: "x", dimension: "x", scale: "linear" },
            { id: "y", dimension: "y", scale },
        ],
        series: [{ id: "a", kind, xAxisId: "x", yAxisId: "y" }],
    });
    const values = { x: column(5, 6, 7), y: column(20, 30, 25) };

    it("an area reaches zero on its value axis, from either side; a line and a scatter do not", () => {
        for (const kind of ["line", "scatter"] as const) {
            const { data, extentOf } = setup(chart(kind));
            data.set("a", values);
            expect(extentOf("y")).toEqual([20, 30]);
        }
        const { data, extentOf } = setup(chart("area"));
        data.set("a", values);
        expect(extentOf("y")).toEqual([0, 30]);
        // only what it measures: x keeps the data's ends
        expect(extentOf("x")).toEqual([5, 7]);
        data.set("a", { x: values.x, y: column(-20, -30, -25) });
        expect(extentOf("y")).toEqual([-30, 0]);
    });

    it("a log axis has no zero for an area to reach", () => {
        const { data, extentOf } = setup(chart("area", "log"));
        data.set("a", values);
        expect(extentOf("y")).toEqual([20, 30]);
    });
});

describe("dataExtentOf with bars", () => {
    const BARS = (barMode: "grouped" | "stacked"): ChartDocument => ({
        version: 1,
        axes: [
            {
                id: "x",
                dimension: "x",
                scale: "band",
                categories: ["a", "b", "c"],
                barMode,
            },
            { id: "y", dimension: "y", scale: "linear" },
        ],
        series: [
            { id: "m", kind: "bar", xAxisId: "x", yAxisId: "y" },
            { id: "n", kind: "bar", xAxisId: "x", yAxisId: "y" },
            { id: "l", kind: "line", xAxisId: "x", yAxisId: "y" },
        ],
    });
    const index = column(0, 1, 2);

    it("bars reach zero; the other series on the axis still count", () => {
        const { data, extentOf } = setup(BARS("grouped"));
        data.set("m", { x: index, y: column(5, 6, 7) });
        data.set("n", { x: index, y: column(2, 3, 4) });
        expect(extentOf("y")).toEqual([0, 7]);
        data.set("l", { x: index, y: column(-3, 20, 1) });
        expect(extentOf("y")).toEqual([-3, 20]);
        expect(extentOf("x")).toEqual([0, 3]);
    });

    it("stacked bars count by their sums, each sign on its side", () => {
        const { data, extentOf } = setup(BARS("stacked"));
        data.set("m", { x: index, y: column(5, -6, 7) });
        data.set("n", { x: index, y: column(2, -3, Number.NaN) });
        expect(extentOf("y")).toEqual([-9, 7]);
    });

    it("all-zero bars: [0, 1]", () => {
        const { data, extentOf } = setup(BARS("stacked"));
        data.set("m", { x: index, y: column(0, 0, 0) });
        expect(extentOf("y")).toEqual([0, 1]);
    });
});

describe("a log axis' extent over a series that grows", () => {
    it("counts the appended and updated values, as a scan of the series would", () => {
        const data = createChartData();
        const document: ChartDocument = {
            version: 1,
            axes: [
                { id: "x", dimension: "x", scale: "linear" },
                { id: "y", dimension: "y", scale: "log" },
            ],
            series: [{ id: "a", kind: "line", xAxisId: "x", yAxisId: "y" }],
        };
        const model = createChartModel(document);
        const extentOf = dataExtentOf(data);
        const extent = () => extentOf("y", model.get("chart-state"));
        data.set("a", { x: [0, 1, 2], y: [-5, 10, 100] }, { maxLength: 5 });
        expect(extent()).toEqual([10, 100]);
        data.append("a", { x: [3], y: [1000] });
        expect(extent()).toEqual([10, 1000]);
        // the last point is the highest, then not
        data.update("a", { y: 50 });
        expect(extent()).toEqual([10, 100]);
        data.append("a", { x: [4], y: [2] });
        expect(extent()).toEqual([2, 100]);
        // the head leaves: 10 with it
        data.append("a", { x: [5, 6], y: [20, 30] });
        expect([...(data.get("a")?.y ?? [])]).toEqual([100, 50, 2, 20, 30]);
        expect(extent()).toEqual([2, 100]);
        data.append("a", { x: [7, 8, 9], y: [40, 40, 40] });
        expect(extent()).toEqual([20, 40]);
    });
});
