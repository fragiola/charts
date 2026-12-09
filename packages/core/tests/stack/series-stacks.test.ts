import { describe, expect, it } from "vitest";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { dataExtentOf } from "../../src/data/data-extent-of.ts";
import type { ChartDocument } from "../../src/model/chart-types.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";
import { seriesStacks } from "../../src/stack/series-stacks.ts";

const column = (...values: number[]) => new Float64Array(values);
const x = column(0, 1, 2);

function chart(document: ChartDocument, values: Record<string, Float64Array>) {
    const data = createChartData();
    const model = createChartModel(document, { extentOf: dataExtentOf(data) });
    for (const [id, y] of Object.entries(values)) data.set(id, { x, y });
    return { data, model, state: () => model.get("chart-state") };
}

const AREAS: ChartDocument = {
    version: 1,
    axes: [
        { id: "x", dimension: "x", scale: "linear" },
        { id: "y", dimension: "y", scale: "linear" },
    ],
    series: [
        { id: "a", kind: "area", xAxisId: "x", yAxisId: "y", stack: "s" },
        { id: "b", kind: "line", xAxisId: "x", yAxisId: "y", stack: "s" },
        { id: "c", kind: "area", xAxisId: "x", yAxisId: "y", stack: "t" },
        { id: "free", kind: "line", xAxisId: "x", yAxisId: "y" },
        { id: "bar", kind: "bar", xAxisId: "x", yAxisId: "y", stack: "s" },
    ],
};

describe("seriesStacks", () => {
    it("piles the series that share their axes and a stack name; lines and areas together, bars apart", () => {
        const { data, state } = chart(AREAS, {
            a: column(1, 2, 3),
            b: column(10, 10, 10),
            c: column(5, 5, 5),
            free: column(7, 7, 7),
            bar: column(100, 100, 100),
        });
        const { stacks, bySeries } = seriesStacks(state(), data, true);
        expect(stacks.map((stack) => stack.seriesIds)).toEqual([
            ["a", "b"],
            ["c"],
            ["bar"],
        ]);
        expect([...(bySeries.get("b")?.y0 ?? [])]).toEqual([1, 2, 3]);
        expect([...(bySeries.get("b")?.y1 ?? [])]).toEqual([11, 12, 13]);
        expect(bySeries.has("free")).toBe(false);
        expect(stacks[0]?.extent).toEqual([0, 13]);
        expect(stacks[0]?.valueAxisId).toBe("y");
    });

    it("keeps the layers while nothing they are made of changes, and makes them again when it does", () => {
        const { data, model, state } = chart(AREAS, {
            a: column(1, 2, 3),
            b: column(10, 10, 10),
        });
        const first = seriesStacks(state(), data, true);
        expect(seriesStacks(state(), data, true)).toBe(first);
        // a viewport change is a new state over the same series and axes
        model.run("viewport.zoom", { axisId: "x", domain: [0, 1] });
        expect(seriesStacks(state(), data, true)).toBe(first);
        // another series' data: the stack's own columns are kept
        data.set("free", { x, y: column(1, 1, 1) });
        const second = seriesStacks(state(), data, true);
        expect(second.bySeries.get("b")).toBe(first.bySeries.get("b"));
        data.set("a", { x, y: column(2, 2, 2) });
        const third = seriesStacks(state(), data, true);
        expect(third.bySeries.get("b")).not.toBe(first.bySeries.get("b"));
        expect([...(third.bySeries.get("b")?.y1 ?? [])]).toEqual([12, 12, 12]);
    });

    it("a hidden series leaves the drawn stack, not the one the axis counts", () => {
        const { data, model, state } = chart(AREAS, {
            a: column(1, 2, 3),
            b: column(10, 10, 10),
        });
        const all = seriesStacks(state(), data, false);
        // nothing hidden: one set of layers for both
        expect(seriesStacks(state(), data, true).bySeries.get("b")).toBe(
            all.bySeries.get("b"),
        );
        model.run("series.hide", { seriesId: "a" });
        const visible = seriesStacks(state(), data, true);
        expect([...(visible.bySeries.get("b")?.y0 ?? [])]).toEqual([0, 0, 0]);
        expect(visible.bySeries.has("a")).toBe(false);
        const counted = seriesStacks(state(), data, false);
        expect([...(counted.bySeries.get("b")?.y1 ?? [])]).toEqual([
            11, 12, 13,
        ]);
        // the axis keeps the hidden series' room
        expect(model.get("chart-state").series[0]?.hidden).toBe(true);
        expect(dataExtentOf(data)("y", state())).toEqual([0, 13]);
    });

    it("reads the offset and the order from the value axis", () => {
        const { data, state } = chart(
            {
                ...AREAS,
                axes: [
                    { id: "x", dimension: "x", scale: "linear" },
                    {
                        id: "y",
                        dimension: "y",
                        scale: "linear",
                        stackOffset: "expand",
                        stackOrder: "reverse",
                    },
                ],
            },
            { a: column(1, 1, 1), b: column(3, 3, 3) },
        );
        const { bySeries, stacks } = seriesStacks(state(), data, true);
        expect([...(bySeries.get("b")?.y1 ?? [])]).toEqual([0.75, 0.75, 0.75]);
        expect([...(bySeries.get("a")?.y0 ?? [])]).toEqual([0.75, 0.75, 0.75]);
        expect(stacks[0]?.extent).toEqual([0, 1]);
        expect(dataExtentOf(data)("y", state())).toEqual([0, 1]);
    });

    it("bars on a band axis stack without a name when its barMode is stacked; horizontal bars stack their x", () => {
        const data = createChartData();
        const document: ChartDocument = {
            version: 1,
            axes: [
                {
                    id: "c",
                    dimension: "y",
                    scale: "band",
                    categories: ["p", "q"],
                    barMode: "stacked",
                },
                { id: "v", dimension: "x", scale: "linear" },
            ],
            series: [
                { id: "m", kind: "bar", xAxisId: "v", yAxisId: "c" },
                { id: "n", kind: "bar", xAxisId: "v", yAxisId: "c" },
            ],
        };
        const model = createChartModel(document);
        const index = column(0, 1);
        data.set("m", { x: column(4, -1), y: index }, { sorted: false });
        data.set("n", { x: column(6, -2), y: index }, { sorted: false });
        const { stacks, bySeries } = seriesStacks(
            model.get("chart-state"),
            data,
            true,
        );
        expect(stacks[0]?.valueAxisId).toBe("v");
        expect([...(bySeries.get("n")?.y0 ?? [])]).toEqual([4, -1]);
        expect([...(bySeries.get("n")?.y1 ?? [])]).toEqual([10, -3]);
        expect(dataExtentOf(data)("v", model.get("chart-state"))).toEqual([
            -3, 10,
        ]);
        expect(dataExtentOf(data)("c", model.get("chart-state"))).toEqual([
            0, 2,
        ]);
    });
});
