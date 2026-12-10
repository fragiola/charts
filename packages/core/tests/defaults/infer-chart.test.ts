// Great defaults: the document `inferChart` writes for each data shape and series kind, and the
// chart the engine draws from it with no scale, domain, tick or colour configuration.
import { describe, expect, it } from "vitest";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { createDataTable } from "../../src/data/create-data-table.ts";
import { dataExtentOf } from "../../src/data/data-extent-of.ts";
import type { ChartSpec } from "../../src/defaults/chart-spec.ts";
import { fillChartData } from "../../src/defaults/fill-chart-data.ts";
import { inferChart } from "../../src/defaults/infer-chart.ts";
import { validateChartSpec } from "../../src/defaults/validate-chart-spec.ts";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";
import {
    ChartValidationError,
    validateChart,
} from "../../src/model/validate-chart.ts";
import { createFakeHost, fakeElement } from "../fixtures/fake-host.ts";

const DAY = 86_400_000;
const START = Date.UTC(2026, 0, 5);
const day = (index: number) => new Date(START + index * DAY);

const daily = createDataTable([
    { day: day(0), visits: 120, orders: 30 },
    { day: day(1), visits: 100, orders: 45 },
    { day: day(2), visits: 140, orders: 20 },
]);
const cities = createDataTable([
    { city: "Lisbon", sales: 3, returns: 1 },
    { city: "Porto", sales: 5, returns: 2 },
    { city: "Faro", sales: 4, returns: 0 },
]);
const points = createDataTable({
    weight: [3.2, 1.5, 4.8, 2.1],
    height: [12, 30, 18, 25],
});

describe("inferChart: one document per data shape and series kind", () => {
    it("a line over dates: a time axis with the data's ends, a nice linear axis without zero", () => {
        expect(
            inferChart(
                { series: [{ kind: "line", x: "day", y: "visits" }] },
                daily,
            ),
        ).toEqual({
            version: 1,
            axes: [
                {
                    id: "x",
                    dimension: "x",
                    scale: "time",
                    extent: [START, START + 2 * DAY],
                },
                {
                    id: "y",
                    dimension: "y",
                    scale: "linear",
                    nice: true,
                    extent: [100, 140],
                },
            ],
            series: [
                {
                    id: "visits",
                    kind: "line",
                    xAxisId: "x",
                    yAxisId: "y",
                    hidden: false,
                },
            ],
        });
    });

    it("an area reaches zero", () => {
        const document = inferChart(
            { series: [{ kind: "area", x: "day", y: "visits" }] },
            daily,
        );
        expect(document.axes[1]).toMatchObject({ extent: [0, 140] });
        expect(document.series[0]).toMatchObject({ kind: "area" });
    });

    it("bars over strings: a band axis with the categories, a nice value axis from zero, vertical", () => {
        expect(
            inferChart(
                { series: [{ kind: "bar", x: "city", y: "sales" }] },
                cities,
            ),
        ).toEqual({
            version: 1,
            axes: [
                {
                    id: "x",
                    dimension: "x",
                    scale: "band",
                    categories: ["Lisbon", "Porto", "Faro"],
                },
                {
                    id: "y",
                    dimension: "y",
                    scale: "linear",
                    nice: true,
                    extent: [0, 5],
                },
            ],
            series: [
                {
                    id: "sales",
                    kind: "bar",
                    xAxisId: "x",
                    yAxisId: "y",
                    hidden: false,
                    orientation: "vertical",
                },
            ],
        });
    });

    it("bars with the strings on y are horizontal, measured on x", () => {
        const document = inferChart(
            { series: [{ kind: "bar", x: "sales", y: "city" }] },
            cities,
        );
        expect(document.axes).toEqual([
            {
                id: "x",
                dimension: "x",
                scale: "linear",
                nice: true,
                extent: [0, 5],
            },
            {
                id: "y",
                dimension: "y",
                scale: "band",
                categories: ["Lisbon", "Porto", "Faro"],
            },
        ]);
        expect(document.series[0]).toMatchObject({
            id: "sales",
            orientation: "horizontal",
        });
    });

    it("a scatter of numbers: two nice linear axes with the data's ends", () => {
        const document = inferChart(
            { series: [{ kind: "scatter", x: "weight", y: "height" }] },
            points,
        );
        expect(document.axes).toEqual([
            {
                id: "x",
                dimension: "x",
                scale: "linear",
                nice: true,
                extent: [1.5, 4.8],
            },
            {
                id: "y",
                dimension: "y",
                scale: "linear",
                nice: true,
                extent: [12, 30],
            },
        ]);
    });

    it("a line along numbers keeps the x axis' ends as they are", () => {
        const table = createDataTable({ x: [0, 1, 2.5], y: [1, 2, 3] });
        const [x, y] = inferChart(
            { series: [{ kind: "line", x: "x", y: "y" }] },
            table,
        ).axes;
        expect(x).toEqual({
            id: "x",
            dimension: "x",
            scale: "linear",
            extent: [0, 2.5],
        });
        expect(y?.nice).toBe(true);
    });

    it("stacks: the name, the axis' offset and order, the sums in the domain", () => {
        const document = inferChart(
            {
                series: [
                    { kind: "bar", x: "city", y: "sales", stack: true },
                    { kind: "bar", x: "city", y: "returns", stack: true },
                ],
            },
            cities,
        );
        expect(document.axes[1]).toEqual({
            id: "y",
            dimension: "y",
            scale: "linear",
            nice: true,
            stackOffset: "diverging",
            stackOrder: "series",
            extent: [0, 7],
        });
        expect(document.series.map((entry) => entry.stack)).toEqual([
            "stack",
            "stack",
        ]);
    });

    it("series share an axis per dimension and scale, and take ids from their fields", () => {
        const document = inferChart(
            {
                series: [
                    { kind: "line", x: "day", y: "visits" },
                    { kind: "line", x: "day", y: "orders" },
                    { kind: "area", x: "day", y: "orders" },
                    { kind: "line", x: "day", y: "orders", id: "mine" },
                ],
            },
            daily,
        );
        expect(document.axes.map((axis) => axis.id)).toEqual(["x", "y"]);
        expect(document.series.map((entry) => entry.id)).toEqual([
            "visits",
            "orders",
            "orders-2",
            "mine",
        ]);
        // the area brings zero in; the lines alone would start at 20
        expect(document.axes[1]?.extent).toEqual([0, 140]);
    });

    it("fields of another type get an axis of their own", () => {
        const table = createDataTable([
            { day: day(0), step: 1, city: "Lisbon", value: 2 },
            { day: day(1), step: 2, city: "Porto", value: 3 },
        ]);
        const document = inferChart(
            {
                series: [
                    { kind: "line", x: "day", y: "value", id: "a" },
                    { kind: "scatter", x: "step", y: "value", id: "b" },
                    { kind: "bar", x: "city", y: "value", id: "c" },
                ],
            },
            table,
        );
        expect(
            document.axes.map((axis) => [axis.id, axis.dimension, axis.scale]),
        ).toEqual([
            ["x", "x", "time"],
            ["y", "y", "linear"],
            ["x-2", "x", "linear"],
            ["x-3", "x", "band"],
        ]);
        expect(document.series.map((entry) => entry.xAxisId)).toEqual([
            "x",
            "x-2",
            "x-3",
        ]);
    });

    it("takes the spec's own choices over the inferred ones", () => {
        const document = inferChart(
            {
                series: [
                    {
                        kind: "line",
                        x: "day",
                        y: "visits",
                        curve: "monotone",
                        connectGaps: true,
                        hidden: true,
                    },
                ],
                timeZone: "America/Sao_Paulo",
                x: { tickCount: 4 },
                y: { scale: "log", nice: false },
            },
            daily,
        );
        expect(document.timeZone).toBe("America/Sao_Paulo");
        expect(document.axes[0]).toMatchObject({ scale: "time", tickCount: 4 });
        expect(document.axes[1]).toMatchObject({
            scale: "log",
            nice: false,
            extent: [100, 140],
        });
        expect(document.series[0]).toMatchObject({
            curve: "monotone",
            connectGaps: true,
            hidden: true,
        });
    });

    it('leaves the domains to the data store with extents: "data"', () => {
        const spec: ChartSpec = {
            series: [{ kind: "area", x: "day", y: "visits" }],
            extents: "data",
        };
        const document = inferChart(spec, daily);
        expect(document.axes.some((axis) => "extent" in axis)).toBe(false);
        // the store gives the same domain the document would have had
        const data = createChartData();
        expect(fillChartData(data, spec, daily)).toEqual({
            ok: true,
            value: { seriesIds: ["visits"] },
        });
        const model = createChartModel(document);
        expect(dataExtentOf(data)("y", model.get("chart-state"))).toEqual([
            0, 140,
        ]);
    });
});

describe("inferChart: the edges of the data", () => {
    const spec: ChartSpec = { series: [{ kind: "line", x: "x", y: "y" }] };

    it("no rows: the axes of numbers, no domain written (the engine draws [0, 1])", () => {
        const table = createDataTable([], { fields: { x: "x", y: "y" } });
        expect(inferChart(spec, table).axes).toEqual([
            { id: "x", dimension: "x", scale: "linear" },
            { id: "y", dimension: "y", scale: "linear", nice: true },
        ]);
    });

    it("a single row: a domain around its one value", () => {
        const table = createDataTable([{ x: day(0), y: 120 }]);
        expect(inferChart(spec, table).axes).toMatchObject([
            { scale: "time", extent: [START - DAY / 2, START + DAY / 2] },
            { scale: "linear", extent: [60, 180] },
        ]);
        const zero = createDataTable([{ x: 4, y: 0 }]);
        expect(inferChart(spec, zero).axes[1]?.extent).toEqual([0, 1]);
    });

    it("a column with no value at all: numbers, and no domain", () => {
        const table = createDataTable([
            { x: 1, y: null },
            { x: 2, y: null },
        ]);
        const document = inferChart(spec, table);
        expect(document.axes.map((axis) => axis.scale)).toEqual([
            "linear",
            "linear",
        ]);
        expect(document.axes.some((axis) => "extent" in axis)).toBe(false);
        expect(validateChart(document)).toEqual([]);
    });

    it("values of mixed types: the column's type is its first value's, the others are gaps the table lists", () => {
        const table = createDataTable([
            { x: 1, y: 10 },
            { x: 2, y: "many" },
            { x: 3, y: 30 },
        ]);
        expect(table.issues).toEqual([
            { path: "/y/1", message: "is not a number: left out as a gap" },
        ]);
        expect(inferChart(spec, table).axes[1]).toMatchObject({
            scale: "linear",
            extent: [10, 30],
        });
    });
});

describe("inferChart: points on categories, and axes a series names", () => {
    it("a line over strings: a band axis with the categories, and the line beside the bars on it", () => {
        const document = inferChart(
            {
                series: [
                    { kind: "bar", x: "city", y: "sales" },
                    { kind: "line", x: "city", y: "returns" },
                ],
            },
            cities,
        );
        expect(document.axes).toEqual([
            {
                id: "x",
                dimension: "x",
                scale: "band",
                categories: ["Lisbon", "Porto", "Faro"],
            },
            {
                id: "y",
                dimension: "y",
                scale: "linear",
                nice: true,
                extent: [0, 5],
            },
        ]);
        expect(document.series.map((entry) => entry.kind)).toEqual([
            "bar",
            "line",
        ]);
        expect(validateChart(document)).toEqual([]);
    });

    it("an area and a scatter take a category x too; a scatter a category y", () => {
        expect(
            validateChartSpec(
                {
                    series: [
                        { kind: "area", x: "city", y: "sales" },
                        { kind: "scatter", x: "city", y: "returns" },
                        { kind: "scatter", x: "sales", y: "city" },
                    ],
                },
                cities,
            ),
        ).toEqual([]);
    });

    it("a line whose category comes back is not in the order of x", () => {
        const table = createDataTable([
            { city: "Lisbon", sales: 1 },
            { city: "Porto", sales: 2 },
            { city: "Lisbon", sales: 3 },
        ]);
        expect(
            validateChartSpec(
                { series: [{ kind: "line", x: "city", y: "sales" }] },
                table,
            ).map((issue) => issue.path),
        ).toEqual(["/series/0/x"]);
    });

    it("a series that names its y axis gets a second value axis, with its own extent", () => {
        const spec: ChartSpec = {
            series: [
                { kind: "bar", x: "city", y: "sales" },
                { kind: "line", x: "city", y: "returns", yAxisId: "rate" },
            ],
            axes: { rate: { tickCount: 3 }, y: { nice: false } },
        };
        const document = inferChart(spec, cities);
        expect(document.axes.map((axis) => axis.id)).toEqual([
            "x",
            "y",
            "rate",
        ]);
        expect(document.axes[1]).toEqual({
            id: "y",
            dimension: "y",
            scale: "linear",
            nice: false,
            extent: [0, 5],
        });
        expect(document.axes[2]).toEqual({
            id: "rate",
            dimension: "y",
            scale: "linear",
            nice: true,
            tickCount: 3,
            extent: [0, 2],
        });
        expect(document.series[1]).toMatchObject({
            xAxisId: "x",
            yAxisId: "rate",
        });
        // two series naming the same axis share it; an inferred id is never one a series named
        const shared = inferChart(
            {
                series: [
                    { kind: "line", x: "city", y: "sales", yAxisId: "y-2" },
                    { kind: "line", x: "city", y: "returns", yAxisId: "y-2" },
                    { kind: "line", x: "city", y: "sales", id: "again" },
                ],
            },
            cities,
        );
        expect(shared.axes.map((axis) => axis.id)).toEqual(["x", "y-2", "y"]);
    });

    it("an axis named for another dimension or scale is an issue", () => {
        expect(
            validateChartSpec(
                {
                    series: [
                        { kind: "bar", x: "city", y: "sales" },
                        { kind: "line", x: "city", y: "returns", yAxisId: "x" },
                    ],
                },
                cities,
            ).map((issue) => issue.path),
        ).toEqual(["/series/1/yAxisId"]);
    });
});

describe("validateChartSpec", () => {
    const issuesOf = (spec: ChartSpec, table = cities) =>
        validateChartSpec(spec, table).map((issue) => issue.path);

    it("lists what a table cannot draw, by path", () => {
        expect(
            issuesOf({
                series: [
                    { kind: "bar", x: "city", y: "nothing" },
                    { kind: "bar", x: "sales", y: "returns" },
                    { kind: "line", x: "sales", y: "city" },
                    { kind: "area", x: "returns", y: "city" },
                    { kind: "pie" as "bar", x: "city", y: "sales" },
                    { kind: "bar", x: "city", y: "sales", id: "a" },
                    { kind: "bar", x: "city", y: "returns", id: "a" },
                ],
            }),
        ).toEqual([
            "/series/0/y",
            "/series/1",
            "/series/2/y",
            "/series/2/x",
            "/series/3/y",
            "/series/3/x",
            "/series/4/kind",
            "/series/6/id",
        ]);
        expect(issuesOf({} as ChartSpec)).toEqual(["/series"]);
    });

    it("a line or an area takes rows in the order of x; a scatter takes any", () => {
        const table = createDataTable({ x: [1, 3, 2], y: [1, 2, 3] });
        expect(
            validateChartSpec(
                { series: [{ kind: "line", x: "x", y: "y" }] },
                table,
            ),
        ).toEqual([
            {
                path: "/series/0/x",
                message:
                    "is not ascending at row 2 (a line series takes rows in the order of x)",
            },
        ]);
        expect(
            issuesOf({ series: [{ kind: "scatter", x: "x", y: "y" }] }, table),
        ).toEqual([]);
    });

    it("its messages are sentences: an area series, a line series", () => {
        const unsorted = createDataTable({ x: [1, 3, 2], y: [1, 2, 3] });
        const named = createDataTable([
            { day: 1, city: "Lisbon" },
            { day: 2, city: "Porto" },
        ]);
        const messages = [
            ...validateChartSpec(
                { series: [{ kind: "area", x: "x", y: "y" }] },
                unsorted,
            ),
            ...validateChartSpec(
                { series: [{ kind: "area", x: "day", y: "city" }] },
                named,
            ),
            ...validateChart({
                version: 1,
                axes: [],
                series: [{ id: "a", kind: "area" }],
            }),
        ].map((issue) => issue.message);
        expect(messages).toEqual([
            "is not ascending at row 2 (an area series takes rows in the order of x)",
            "an area series measures numbers or dates on y, not strings",
            "is required for an area series",
            "is required for an area series",
        ]);
        // a scatter may have a category on y: a point sits in the middle of its band
        expect(
            validateChartSpec(
                { series: [{ kind: "scatter", x: "day", y: "city" }] },
                named,
            ),
        ).toEqual([]);
    });

    it("a bar takes one row per category", () => {
        const table = createDataTable([
            { city: "Lisbon", sales: 1 },
            { city: "Lisbon", sales: 2 },
        ]);
        expect(
            issuesOf(
                { series: [{ kind: "bar", x: "city", y: "sales" }] },
                table,
            ),
        ).toEqual(["/series/0/x"]);
    });

    it("inferChart throws them as a ChartValidationError; fillChartData returns the first", () => {
        const spec: ChartSpec = {
            series: [
                { kind: "bar", x: "city", y: "sales" },
                { kind: "bar", x: "city", y: "nothing" },
            ],
        };
        let thrown: unknown;
        try {
            inferChart(spec, cities);
        } catch (error) {
            thrown = error;
        }
        expect(thrown).toBeInstanceOf(ChartValidationError);
        expect((thrown as ChartValidationError).issues).toEqual([
            { path: "/series/1/y", message: 'names no field ("nothing")' },
        ]);
        const data = createChartData();
        expect(fillChartData(data, spec, cities)).toMatchObject({
            ok: false,
            error: { code: "invalid_payload", path: "/series/1/y" },
        });
        // the series that are right are stored all the same
        expect(data.get("sales")?.length).toBe(3);
        expect(() =>
            inferChart(
                {
                    series: [{ kind: "bar", x: "city", y: "sales" }],
                    timeZone: "Mars/Olympus",
                },
                cities,
            ),
        ).toThrow(ChartValidationError);
    });
});

describe("fillChartData", () => {
    it("stores the table's columns as they are: no copy, shared by the series that read them", () => {
        const data = createChartData();
        const spec: ChartSpec = {
            series: [
                { kind: "line", x: "day", y: "visits" },
                { kind: "scatter", x: "day", y: "orders" },
            ],
        };
        expect(fillChartData(data, spec, daily).ok).toBe(true);
        expect(data.get("visits")?.x).toBe(daily.columns.day?.values);
        expect(data.get("orders")?.x).toBe(daily.columns.day?.values);
        expect(data.get("visits")?.y).toBe(daily.columns.visits?.values);
        expect(data.get("visits")?.sorted).toBe(true);
        expect(data.get("orders")?.sorted).toBe(false);
    });
});

describe("a chart from rows and a list of series kinds, with nothing else configured", () => {
    function draw(spec: ChartSpec, table = daily) {
        const data = createChartData();
        expect(fillChartData(data, spec, table).ok).toBe(true);
        const model = createChartModel(inferChart(spec, table));
        const fake = createFakeHost();
        const engine = createChartEngine({ model, data, host: fake.host });
        engine.adapter.setLayout({
            insets: { top: 0, bottom: 0, start: 0, end: 0 },
            direction: "ltr",
        });
        // the fake element is 1000 × 400
        engine.adapter.attach(fakeElement());
        return engine.get("view");
    }
    const ys = (points: Float32Array) =>
        [...points].filter((_, index) => index % 2 === 1);
    const xs = (points: Float32Array) =>
        [...points].filter((_, index) => index % 2 === 0);

    it("draws a line from edge to edge, on a nice value axis", () => {
        const view = draw({
            series: [{ kind: "line", x: "day", y: "visits" }],
            timeZone: "UTC",
        });
        const [line] = view.series;
        expect(line).toMatchObject({ seriesId: "visits", index: 1 });
        expect(xs(line?.points ?? new Float32Array())).toEqual([0, 500, 1000]);
        // 100 to 140 is already nice: 120 is in the middle, 100 at the bottom, 140 at the top
        expect(view.axisBy.y?.domain).toEqual([100, 140]);
        expect(ys(line?.points ?? new Float32Array())).toEqual([200, 400, 0]);
        // a tick per 40 px of height, per 80 px of width
        expect(view.axisBy.y?.ticks.map((tick) => tick.value)).toEqual([
            100, 105, 110, 115, 120, 125, 130, 135, 140,
        ]);
        // two days over 1000 px: the interval comes from the span shown
        expect(view.axisBy.x?.interval).toEqual({ unit: "hour", step: 3 });
        expect(view.axisBy.x?.ticks).toHaveLength(17);
    });

    it("draws bars from zero, one per category, and takes series indexes in the document's order", () => {
        const view = draw(
            {
                series: [
                    { kind: "bar", x: "city", y: "sales" },
                    { kind: "bar", x: "city", y: "returns" },
                ],
            },
            cities,
        );
        expect(view.axisBy.y?.domain).toEqual([0, 5]);
        expect(view.axisBy.x?.ticks.map((tick) => tick.value)).toEqual([
            0, 1, 2,
        ]);
        expect(
            view.series.map((entry) => [entry.seriesId, entry.index]),
        ).toEqual([
            ["sales", 1],
            ["returns", 2],
        ]);
        const [sales] = view.series;
        expect(sales?.bars).toHaveLength(3);
        // 400 px for 5: Lisbon's 3 is 240 px tall, standing on the bottom
        expect(sales?.bars[0]).toMatchObject({ y: 160, height: 240 });
        expect(sales?.orientation).toBe("vertical");
    });

    it("draws a scatter inside two nice axes", () => {
        const view = draw(
            { series: [{ kind: "scatter", x: "weight", y: "height" }] },
            points,
        );
        // the data's ends (1.5 to 4.8, 12 to 30) widened to their tick steps
        expect(view.axisBy.x?.domain).toEqual([1.4, 4.8]);
        expect(view.axisBy.y?.domain).toEqual([12, 30]);
        const [scatter] = view.series;
        expect(scatter?.length).toBe(4);
        // (4.8, 18) is on the right edge; (1.5, 30) at the top
        expect(scatter?.points[4]).toBe(1000);
        expect(scatter?.points[3]).toBe(0);
    });
});

describe("inferChart: a base field (two-field series)", () => {
    const ranges = createDataTable([
        { city: "Lisbon", low: 12, high: 20 },
        { city: "Porto", low: 9, high: 17 },
    ]);

    it("stores the base, and spans the value axis over both fields with no zero", () => {
        const spec: ChartSpec = {
            series: [{ kind: "bar", x: "city", y: "high", base: "low" }],
        };
        const document = inferChart(spec, ranges);
        expect(document.axes.find((axis) => axis.id === "y")?.extent).toEqual([
            9, 20,
        ]);
        const data = createChartData();
        expect(fillChartData(data, spec, ranges).ok).toBe(true);
        expect([...(data.get("high")?.fields?.base ?? [])]).toEqual([12, 9]);
    });

    it("refuses a base that is missing, read by a line, or of another type", () => {
        expect(
            validateChartSpec(
                {
                    series: [
                        { kind: "area", x: "city", y: "high", base: "nope" },
                    ],
                },
                ranges,
            ),
        ).toEqual([
            { path: "/series/0/base", message: 'names no field ("nope")' },
        ]);
        expect(
            validateChartSpec(
                {
                    series: [
                        { kind: "line", x: "city", y: "high", base: "low" },
                    ],
                },
                ranges,
            )[0]?.path,
        ).toBe("/series/0/base");
        expect(
            validateChartSpec(
                {
                    series: [
                        { kind: "bar", x: "city", y: "high", base: "city" },
                    ],
                },
                ranges,
            )[0]?.path,
        ).toBe("/series/0/base");
    });
});
