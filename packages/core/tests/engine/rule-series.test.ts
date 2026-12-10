// The rule kind (Epic #62, Issue #58): a segment per point from its base (its `fields.base`, else
// the value axis' zero) to its value. The view holds both ends in pixels and the segments in data
// space for the painters; hover, keyboard, table and brush reach its points, standing on x or
// (horizontal, on a band y axis) on y, in any order they are stored.
import { describe, expect, it } from "vitest";
import {
    createChartData,
    type SeriesInput,
} from "../../src/data/create-chart-data.ts";
import { createDataTable } from "../../src/data/create-data-table.ts";
import { dataExtentOf } from "../../src/data/data-extent-of.ts";
import { inferChart } from "../../src/defaults/infer-chart.ts";
import { validateChartSpec } from "../../src/defaults/validate-chart-spec.ts";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import { drawnPoints } from "../../src/geometry/drawn-points.ts";
import { rulePath, ruleSegments } from "../../src/geometry/rule-segments.ts";
import { pointValues } from "../../src/geometry/tooltip-anchor.ts";
import { pointsInBrush } from "../../src/hit/points-in-brush.ts";
import type { ChartAnnouncement } from "../../src/keyboard/announcement.ts";
import type {
    ChartDocument,
    SeriesDescriptor,
} from "../../src/model/chart-types.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";
import { validateChart } from "../../src/model/validate-chart.ts";
import { chartDataTable } from "../../src/table/chart-data-table.ts";
import { createFakeHost, fakeElement } from "../fixtures/fake-host.ts";

const column = (...values: number[]) => new Float64Array(values);
/** No insets: the plot is the fake element, 1000 × 400. */
const INSETS = { top: 0, bottom: 0, start: 0, end: 0 };

function chart(document: ChartDocument, values: Record<string, SeriesInput>) {
    const data = createChartData();
    const model = createChartModel(document, {
        extentOf: dataExtentOf(data),
        data,
    });
    for (const [id, series] of Object.entries(values)) {
        // a rule's points come in any order
        expect(data.set(id, series, { sorted: false }).ok).toBe(true);
    }
    const fake = createFakeHost();
    const engine = createChartEngine({ model, data, host: fake.host });
    engine.adapter.setLayout({ insets: INSETS });
    engine.adapter.attach(fakeElement());
    const announcements: ChartAnnouncement[] = [];
    engine.subscribe((change) => {
        const said = change === "announcement" && engine.get("announcement");
        if (said) announcements.push(said);
    });
    const series = (id: string) => {
        const view = engine
            .get("view")
            .series.find((entry) => entry.seriesId === id);
        if (!view) throw new Error(`no series ${id}`);
        return view;
    };
    return { data, model, engine, series, announcements };
}

const pairs = (points: Float32Array, length = points.length / 2) =>
    Array.from({ length }, (_, i) => [points[i * 2], points[i * 2 + 1]]);

const RULES = (
    x: "linear" | "time" | "band" = "linear",
    y: "linear" | "band" = "linear",
    categories?: string[],
): ChartDocument => ({
    version: 1,
    axes: [
        {
            id: "x",
            dimension: "x",
            scale: x,
            ...(x === "band" ? { categories } : {}),
        },
        {
            id: "y",
            dimension: "y",
            scale: y,
            ...(y === "band" ? { categories } : {}),
        },
    ],
    series: [{ id: "r", kind: "rule", xAxisId: "x", yAxisId: "y" }],
});

describe("the rule kind in the model", () => {
    it("is a cartesian kind: series.add takes it, without a stack", () => {
        const model = createChartModel({
            version: 1,
            axes: [
                { id: "x", dimension: "x", scale: "linear" },
                { id: "y", dimension: "y", scale: "linear" },
            ],
            series: [],
        });
        expect(
            model.run("series.add", {
                id: "r",
                kind: "rule",
                xAxisId: "x",
                yAxisId: "y",
            }).ok,
        ).toBe(true);
        const stacked = model.run("series.add", {
            id: "s",
            kind: "rule",
            xAxisId: "x",
            yAxisId: "y",
            stack: "a",
        });
        expect(stacked.ok).toBe(false);
        expect(
            validateChart({
                ...RULES(),
                series: [{ ...RULES().series[0], stack: "a" }],
            }),
        ).toEqual([
            {
                path: "/series/0/stack",
                message: "is not taken by a rule series",
            },
        ]);
        // it names both axes, as every cartesian kind
        expect(
            validateChart({
                ...RULES(),
                series: [{ id: "r", kind: "rule" }],
            }).map((issue) => issue.path),
        ).toEqual(["/series/0/xAxisId", "/series/0/yAxisId"]);
    });
});

describe("a vertical rule", () => {
    it("stands from the value axis' zero to its value (a lollipop), which reaches zero", () => {
        const { series, engine } = chart(RULES(), {
            // stored in any order
            r: { x: column(4, 0, 2), y: column(20, 40, 10) },
        });
        expect(engine.get("view").axisBy.y?.domain).toEqual([0, 40]);
        const view = series("r");
        expect(view.kind).toBe("rule");
        expect(view.orientation).toBe("vertical");
        expect(view.length).toBe(3);
        expect(view.baseLength).toBe(3);
        expect(pairs(view.points)).toEqual([
            [1000, 200],
            [0, 0],
            [500, 300],
        ]);
        expect(pairs(view.base)).toEqual([
            [1000, 400],
            [0, 400],
            [500, 400],
        ]);
        expect(view.path).toBe("M1000,400L1000,200M0,400L0,0M500,400L500,300");
        // the painters' buffers: three slots per point (base end, value end, a break)
        const [run] = view.buffers.runs;
        if (run?.kind !== "polyline") throw new Error("not a polyline");
        expect(Array.from(run.xs.slice(0, 3))).toEqual([4, 4, Number.NaN]);
        expect(Array.from(run.ys.slice(0, 3))).toEqual([0, 20, Number.NaN]);
        expect(run.xs.length).toBe(9);
    });

    it("makes its segments' buffers only when a painter reads them: an append drawn in SVG lays out nothing", () => {
        const { series, engine, data } = chart(RULES(), {
            r: { x: column(0, 1, 2), y: column(1, 2, 3) },
        });
        const runs = engine.get("view-stats").layoutRuns;
        expect(data.append("r", { x: [3], y: [4] }).ok).toBe(true);
        expect(series("r").path).toContain("M");
        expect(engine.get("view-stats").layoutRuns).toBe(runs);
        // read, they are made once
        const { buffers } = series("r");
        expect(engine.get("view-stats").layoutRuns).toBe(runs + 1);
        expect(series("r").buffers).toBe(buffers);
        expect(engine.get("view-stats").layoutRuns).toBe(runs + 1);
    });

    it("spans its base to its value with fields.base (error bars), not reaching zero", () => {
        const { series, engine, model, data } = chart(RULES(), {
            r: {
                x: column(0, 1, 2, 3, 4),
                y: column(30, 40, 35, 25, 20),
                fields: { base: column(20, 30, Number.NaN, 15, 10) },
            },
        });
        expect(engine.get("view").axisBy.y?.domain).toEqual([10, 40]);
        const view = series("r");
        // a point with no base draws no segment: both its ends are gaps
        expect(pairs(view.points)[2]).toEqual([Number.NaN, Number.NaN]);
        expect(pairs(view.base)).toEqual([
            [0, 266.6666564941406],
            [250, 133.3333282470703],
            [Number.NaN, Number.NaN],
            [750, 333.3333435058594],
            [1000, 400],
        ]);
        const rules = ruleSegments(view, data, 100);
        expect(rules.map((rule) => [rule.index, rule.base])).toEqual([
            [0, 20],
            [1, 30],
            [3, 15],
            [4, 10],
        ]);
        expect(ruleSegments(view, data, 3)).toEqual([]);
        // a brush meets a rule's span on its value axis
        const refs = pointsInBrush(model.get("chart-state"), data, {
            ranges: [{ axisId: "y", range: [26, 28] }],
        });
        expect(refs.map((ref) => ref.index)).toEqual([0]);
    });

    it("stands on a time axis and in the middle of a band", () => {
        const day = 86_400_000;
        const timed = chart(RULES("time"), {
            r: { x: column(0, 2 * day, 4 * day), y: column(10, 20, 40) },
        });
        expect(pairs(timed.series("r").points)).toEqual([
            [0, 300],
            [500, 200],
            [1000, 0],
        ]);
        const banded = chart(RULES("band", "linear", ["a", "b", "c", "d"]), {
            r: { x: column(0, 1, 2, 3), y: column(10, 20, 40, 30) },
        });
        const axis = banded.engine.get("view").axisBy.x;
        if (axis?.scale.kind !== "band") throw new Error("no band axis");
        const band = axis.scale;
        const middle = (index: number) =>
            Math.fround(band.position(index) + band.bandwidth / 2);
        const view = banded.series("r");
        expect(pairs(view.points).map(([x]) => x)).toEqual([
            middle(0),
            middle(1),
            middle(2),
            middle(3),
        ]);
        expect(pairs(view.base).map(([, y]) => y)).toEqual([
            400, 400, 400, 400,
        ]);
    });

    it("hovers the nearest point by x, then the series whose segment is nearest across", () => {
        const { engine, series } = chart(
            {
                ...RULES(),
                series: [
                    { id: "r", kind: "rule", xAxisId: "x", yAxisId: "y" },
                    { id: "s", kind: "rule", xAxisId: "x", yAxisId: "y" },
                ],
            },
            {
                r: {
                    x: column(0, 2, 4),
                    y: column(40, 30, 20),
                    fields: { base: column(30, 20, 10) },
                },
                s: {
                    x: column(0, 2, 4),
                    y: column(10, 5, 8),
                    fields: { base: column(0, 0, 0) },
                },
            },
        );
        // x 2 is 500 px; y 25 is 150 px: inside r's span, 20 units above s'
        engine.run("hover-at", { x: 480, y: 150 });
        const target = engine.get("hover")?.target;
        expect(target).toMatchObject({
            seriesId: "r",
            index: 1,
            y: 30,
            px: 500,
            py: 100,
            fields: { base: 20 },
        });
        if (!target) throw new Error("no target");
        expect(pointValues(target, series("r"))).toMatchObject({
            alongAxisId: "x",
            along: 2,
            valueAxisId: "y",
            value: 30,
            fields: [{ field: "base", axisId: "y", value: 20 }],
        });
        // near s' segment: s
        engine.run("hover-at", { x: 520, y: 390 });
        expect(engine.get("hover")?.target).toMatchObject({
            seriesId: "s",
            index: 1,
        });
        // every series at that x
        expect(
            engine.get("hover-points").map((point) => point.seriesId),
        ).toEqual(["r", "s"]);
    });

    it("is walked by the keyboard in x order, and its focus record carries its base", () => {
        const { model, announcements } = chart(RULES(), {
            r: {
                x: column(4, 0, 2),
                y: column(20, 40, 10),
                fields: { base: column(1, 2, 3) },
            },
        });
        model.run("focus.first", {});
        model.run("focus.in", {});
        expect(model.get("focus")).toEqual({
            level: "point",
            seriesId: "r",
            index: 1,
        });
        model.run("focus.next", {});
        expect(model.get("focus")).toMatchObject({ index: 2 });
        expect(announcements.at(-1)).toMatchObject({
            kind: "focus",
            index: 2,
            position: 2,
            fields: { base: 3 },
        });
        model.run("focus.next", {});
        expect(model.get("focus")).toMatchObject({ index: 0 });
    });
});

describe("a horizontal rule", () => {
    const CATEGORIES = ["a", "b", "c"];
    // a dumbbell: from 2020's value (its base) to 2025's, one per category on y
    const DUMBBELL = {
        x: column(30, 10, 25),
        y: column(2, 0, 1),
        fields: { base: column(20, 15, 5) },
    };

    it("stands on its category on y and spans x, its value axis", () => {
        const { engine, series } = chart(RULES("linear", "band", CATEGORIES), {
            r: DUMBBELL,
        });
        expect(engine.get("view").axisBy.x?.domain).toEqual([5, 30]);
        const view = series("r");
        expect(view.orientation).toBe("horizontal");
        const axis = engine.get("view").axisBy.y;
        if (axis?.scale.kind !== "band") throw new Error("no band axis");
        const band = axis.scale;
        const middle = (index: number) =>
            Math.fround(band.position(index) + band.bandwidth / 2);
        expect(pairs(view.points)).toEqual([
            [1000, middle(2)],
            [200, middle(0)],
            [800, middle(1)],
        ]);
        expect(pairs(view.base)).toEqual([
            [600, middle(2)],
            [400, middle(0)],
            [0, middle(1)],
        ]);
        const [run] = view.buffers.runs;
        if (run?.kind !== "polyline") throw new Error("not a polyline");
        expect(Array.from(run.xs.slice(0, 2))).toEqual([20, 30]);
        expect(Array.from(run.ys.slice(0, 2))).toEqual([2, 2]);
        // with no base: from the x axis' zero
        const lollipop = chart(RULES("linear", "band", CATEGORIES), {
            r: { x: column(30, 10, 25), y: column(0, 1, 2) },
        });
        expect(lollipop.engine.get("view").axisBy.x?.domain).toEqual([0, 30]);
        expect(pairs(lollipop.series("r").base).map(([x]) => x)).toEqual([
            0, 0, 0,
        ]);
    });

    it("hovers and walks along y, and its tooltip's values are its x and its base", () => {
        const { engine, model, series } = chart(
            RULES("linear", "band", CATEGORIES),
            { r: DUMBBELL },
        );
        const axis = engine.get("view").axisBy.y;
        if (axis?.scale.kind !== "band") throw new Error("no band axis");
        const middle = axis.scale.position(1) + axis.scale.bandwidth / 2;
        engine.run("hover-at", { x: 500, y: middle + 2 });
        const target = engine.get("hover")?.target;
        expect(target).toMatchObject({ seriesId: "r", index: 2, x: 25, y: 1 });
        if (!target) throw new Error("no target");
        expect(pointValues(target, series("r"))).toMatchObject({
            alongAxisId: "y",
            along: 1,
            valueAxisId: "x",
            value: 25,
            fields: [{ field: "base", axisId: "x", value: 5 }],
        });
        // the categories in their order on y: b (index 1), then c (2), then a (0)
        model.run("focus.first", {});
        model.run("focus.in", {});
        expect(model.get("focus")).toMatchObject({ index: 1 });
        model.run("focus.next", {});
        expect(model.get("focus")).toMatchObject({ index: 2 });
        model.run("focus.next", {});
        expect(model.get("focus")).toMatchObject({ index: 0 });
        // the arrows walk down the screen, as horizontal bars
        expect(
            engine.get("keymap").find((entry) => entry.key === "ArrowDown"),
        ).toMatchObject({ action: "next" });
    });

    it("is a data table column of its x, joined on its y, with its base", () => {
        const { data, model } = chart(RULES("linear", "band", CATEGORIES), {
            r: DUMBBELL,
        });
        const state = model.get("chart-state");
        const columns = chartDataTable.columns(
            undefined,
            state.series as readonly SeriesDescriptor[],
            state.axes,
            data,
        );
        expect(
            columns.map((entry) => [
                entry.field,
                entry.values,
                entry.alongAxisId,
                entry.valueAxisId,
            ]),
        ).toEqual([
            [undefined, "x", "y", "x"],
            ["base", "x", "y", "x"],
        ]);
        const joined = chartDataTable.joiner().join(data, columns);
        const { sort, column: sorted } = chartDataTable.sort(
            { direction: "ascending" },
            columns,
            state.axes,
        );
        const order = chartDataTable.order(joined, sort, sorted);
        const rows = [0, 1, 2].map((at) =>
            chartDataTable.row(joined, order, at, columns),
        );
        expect(
            rows.map((row) => [
                row.key,
                ...row.cells.map((cell) => cell.value),
            ]),
        ).toEqual([
            [0, 10, 15],
            [1, 25, 5],
            [2, 30, 20],
        ]);
    });

    it("holds in a brush when its span meets the range on x", () => {
        const { data, model } = chart(RULES("linear", "band", CATEGORIES), {
            r: DUMBBELL,
        });
        const refs = pointsInBrush(model.get("chart-state"), data, {
            ranges: [{ axisId: "x", range: [21, 24] }],
        });
        // [20, 30] and [5, 25] meet 21..24; [10, 15] does not
        expect(refs.map((ref) => ref.index)).toEqual([0, 2]);
    });
});

describe("rule parts' geometry", () => {
    it("draws a rule's path with caps across each end", () => {
        const rule = { px: 10, py: 20, bx: 10, by: 80 };
        expect(rulePath(rule)).toBe("M10,80L10,20");
        expect(rulePath(rule, 6)).toBe("M10,80L10,20M7,80L13,80M7,20L13,20");
        expect(
            rulePath({ px: 50, py: 5, bx: 20, by: 5 }, 4, "horizontal"),
        ).toBe("M20,5L50,5M20,3L20,7M50,3L50,7");
    });

    it("places the points of either end", () => {
        const { data, series } = chart(RULES(), {
            r: {
                x: column(0, 4),
                y: column(40, 20),
                fields: { base: column(10, Number.NaN) },
            },
        });
        const view = series("r");
        expect(
            drawnPoints(view, data, 100).map((point) => [point.px, point.py]),
        ).toEqual([[0, 0]]);
        expect(
            drawnPoints(view, data, 100, "base").map((point) => [
                point.index,
                point.px,
                point.py,
            ]),
        ).toEqual([[0, 0, 400]]);
    });
});

describe("a rule from rows", () => {
    const table = createDataTable([
        { country: "b", low: 3, high: 9 },
        { country: "a", low: 1, high: 4 },
    ]);

    it("is inferred horizontal from a category y, with its base field", () => {
        const document = inferChart(
            {
                series: [
                    { kind: "rule", x: "high", y: "country", base: "low" },
                ],
            },
            table,
        );
        expect(document.series[0]).toMatchObject({
            kind: "rule",
            orientation: "horizontal",
        });
        expect(document.axes.find((axis) => axis.id === "x")?.extent).toEqual([
            1, 9,
        ]);
    });

    it("refuses two category fields and a stack", () => {
        expect(
            validateChartSpec(
                { series: [{ kind: "rule", x: "country", y: "country" }] },
                table,
            ).map((issue) => issue.path),
        ).toEqual(["/series/0"]);
        expect(
            validateChartSpec(
                {
                    series: [
                        { kind: "rule", x: "country", y: "high", stack: true },
                    ],
                },
                table,
            ).map((issue) => issue.path),
        ).toEqual(["/series/0/stack"]);
    });
});
