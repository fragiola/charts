import { describe, expect, it } from "vitest";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { dataExtentOf } from "../../src/data/data-extent-of.ts";
import { streamWork } from "../../src/data/stream-work.ts";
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

describe("dataExtentOf: ranged bars and areas (fields.base)", () => {
    const RANGED = (
        kind: "bar" | "area",
        scale: "linear" | "log" = "linear",
        stack?: string,
    ): ChartDocument => ({
        version: 1,
        axes:
            kind === "bar"
                ? [
                      {
                          id: "x",
                          dimension: "x",
                          scale: "band",
                          categories: ["a", "b", "c"],
                      },
                      { id: "y", dimension: "y", scale },
                  ]
                : [
                      { id: "x", dimension: "x", scale: "linear" },
                      { id: "y", dimension: "y", scale },
                  ],
        series: [
            {
                id: "a",
                kind,
                xAxisId: "x",
                yAxisId: "y",
                ...(stack !== undefined ? { stack } : {}),
            },
        ],
    });

    it("spans both values, from the lowest to the highest, and does not reach zero", () => {
        for (const kind of ["bar", "area"] as const) {
            const { data, extentOf } = setup(RANGED(kind));
            data.set("a", {
                x: column(0, 1, 2),
                y: column(20, 25, 18),
                fields: { base: column(12, 30, 15) },
            });
            expect(extentOf("y")).toEqual([12, 30]);
        }
    });

    it("leaves out a base where the value is a gap, and a base that is missing", () => {
        const { data, extentOf } = setup(RANGED("area"));
        data.set("a", {
            x: column(0, 1, 2),
            y: column(20, Number.NaN, 18),
            fields: { base: column(12, 2, Number.NaN) },
        });
        expect(extentOf("y")).toEqual([12, 20]);
    });

    it("on a log axis, counts the bases above zero", () => {
        const { data, extentOf } = setup(RANGED("bar", "log"));
        data.set("a", {
            x: column(0, 1, 2),
            y: column(100, 50, 20),
            fields: { base: column(10, 0, 5) },
        });
        expect(extentOf("y")).toEqual([5, 100]);
    });

    it("a horizontal floating bar spans its bases along x", () => {
        const { data, extentOf } = setup({
            version: 1,
            axes: [
                { id: "x", dimension: "x", scale: "linear" },
                {
                    id: "y",
                    dimension: "y",
                    scale: "band",
                    categories: ["a", "b"],
                },
            ],
            series: [
                {
                    id: "a",
                    kind: "bar",
                    xAxisId: "x",
                    yAxisId: "y",
                    orientation: "horizontal",
                },
            ],
        });
        data.set(
            "a",
            {
                x: column(40, 60),
                y: column(0, 1),
                fields: { base: column(10, 30) },
            },
            { sorted: false },
        );
        expect(extentOf("x")).toEqual([10, 60]);
    });

    it("in a stack, the stack wins: the base is ignored", () => {
        const { data, extentOf } = setup(RANGED("area", "linear", "s"));
        data.set("a", {
            x: column(0, 1, 2),
            y: column(20, 25, 18),
            fields: { base: column(12, 30, 15) },
        });
        expect(extentOf("y")).toEqual([0, 25]);
    });

    it("follows a stream that drops its head without counting the kept points again", () => {
        const data = createChartData({ maxLength: 1000 });
        const model = createChartModel(RANGED("area"));
        const extent = dataExtentOf(data);
        const x = new Float64Array(1000).map((_, i) => i);
        data.set("a", {
            x,
            y: new Float64Array(1000).fill(50),
            fields: { base: new Float64Array(1000).map((_, i) => i) },
        });
        const state = model.get("chart-state");
        expect(extent("y", state)).toEqual([0, 999]);
        for (let i = 0; i < 10; i++) {
            // after the first drop (the store moves the columns to arrays with room, once)
            if (i === 1) streamWork.read = 0;
            data.append("a", {
                x: column(1000 + i),
                y: column(50),
                fields: { base: column(1000 + i) },
            });
            expect(extent("y", state)).toEqual([i + 1, 1000 + i]);
        }
        // the store's own work and the window's: never the 1 000 kept points again
        expect(streamWork.read).toBeLessThan(1000);
    });
});

describe("dataExtentOf: streamgraphs (silhouette and wiggle)", () => {
    const STREAM = (
        stackOffset: "silhouette" | "wiggle" | "diverging",
    ): ChartDocument => ({
        version: 1,
        axes: [
            { id: "x", dimension: "x", scale: "linear" },
            { id: "y", dimension: "y", scale: "linear", stackOffset },
        ],
        series: [
            { id: "a", kind: "area", xAxisId: "x", yAxisId: "y", stack: "s" },
            { id: "b", kind: "area", xAxisId: "x", yAxisId: "y", stack: "s" },
        ],
    });
    const x = column(0, 1, 2);

    it("spans the stack's own layers, without reaching zero", () => {
        const { data, extentOf } = setup(STREAM("silhouette"));
        data.set("a", { x, y: column(2, 4, 6) });
        data.set("b", { x, y: column(2, 4, 6) });
        // centred: the widest index (12) from -6 to 6
        expect(extentOf("y")).toEqual([-6, 6]);
        const wiggle = setup(STREAM("wiggle"));
        wiggle.data.set("a", { x, y: column(1, 1, 1) });
        wiggle.data.set("b", { x, y: column(1, 1, 1) });
        // a still stream: the first index' centred pile, -1 to 1
        expect(wiggle.extentOf("y")).toEqual([-1, 1]);
    });

    it("a pile from zero still reaches it", () => {
        const { data, extentOf } = setup(STREAM("diverging"));
        data.set("a", { x, y: column(2, 4, 6) });
        data.set("b", { x, y: column(2, 4, 6) });
        expect(extentOf("y")).toEqual([0, 12]);
    });
});
