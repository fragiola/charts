// The data table's rules, shared by every adapter's `Chart.DataTable`: its columns, its names, its
// sort, its rows, and a join extended by appends and made again on any other change.
import { describe, expect, it, vi } from "vitest";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { createDataTable } from "../../src/data/create-data-table.ts";
import { chartSource } from "../../src/defaults/chart-source.ts";
import type {
    AxisDescriptor,
    ChartDocument,
    SeriesDescriptor,
} from "../../src/model/chart-types.ts";
import { chartDataTable } from "../../src/table/chart-data-table.ts";

const joins = vi.hoisted(() => ({ count: 0 }));
vi.mock("../../src/table/join-series.ts", async (original) => {
    const actual =
        await original<typeof import("../../src/table/join-series.ts")>();
    return {
        ...actual,
        joinSeries: (...args: Parameters<typeof actual.joinSeries>) => {
            joins.count += 1;
            return actual.joinSeries(...args);
        },
    };
});

const f = (...values: number[]) => Float64Array.from(values);

const AXES: AxisDescriptor[] = [
    { id: "x", dimension: "x", scale: "linear" },
    { id: "y", dimension: "y", scale: "linear" },
    {
        id: "month",
        dimension: "y",
        scale: "band",
        categories: ["jan", "feb"],
    },
] as AxisDescriptor[];
const SERIES: SeriesDescriptor[] = [
    { id: "a", kind: "line", xAxisId: "x", yAxisId: "y" },
    { id: "h", kind: "bar", xAxisId: "x", yAxisId: "month" },
] as SeriesDescriptor[];

describe("chartDataTable.columns", () => {
    it("takes the document's series, or the ones given, with their axes and joins", () => {
        const columns = chartDataTable.columns(undefined, SERIES, AXES);
        expect(columns).toEqual([
            {
                seriesId: "a",
                seriesIndex: 1,
                byIndex: false,
                values: "y",
                alongAxisId: "x",
                valueAxisId: "y",
            },
            // a horizontal bar: joined on its categories (y), its values its x
            {
                seriesId: "h",
                seriesIndex: 2,
                byIndex: true,
                values: "x",
                alongAxisId: "month",
                valueAxisId: "x",
            },
        ]);
        // beside a chart: no descriptor, no index, no axes
        expect(chartDataTable.columns(["z"], undefined, undefined)).toEqual([
            {
                seriesId: "z",
                seriesIndex: undefined,
                byIndex: false,
                values: "y",
                alongAxisId: undefined,
                valueAxisId: undefined,
            },
        ]);
    });
});

describe("chartDataTable.names and xName", () => {
    it("names the x column by the rows' field, the axis id given, or not at all", () => {
        const table = createDataTable([
            { month: "Jan", revenue: 1 },
            { month: "Feb", revenue: 2 },
        ]);
        const source = chartSource.next(
            {
                table,
                series: [{ kind: "line", x: "month", y: "revenue" }],
                axes: undefined,
                timeZone: undefined,
                extents: undefined,
            },
            undefined,
        );
        const fromRows = chartDataTable.names(source.document, source);
        const id = source.document.series[0]?.id as string;
        expect(fromRows?.fields?.get(id)).toBe("month");
        const columns = chartDataTable.columns(
            undefined,
            [{ id, kind: "line", xAxisId: "x", yAxisId: "y", hidden: false }],
            [],
        );
        expect(chartDataTable.xName(columns, fromRows)).toBe("month");

        const unnamed: ChartDocument = {
            version: 1,
            axes: [
                { dimension: "x", scale: "linear" },
                { id: "y", dimension: "y", scale: "linear" },
            ],
            series: [],
        };
        const names = chartDataTable.names(unnamed);
        expect(names).toEqual({ fields: null, axes: new Set(["y"]) });
        const made = chartDataTable.columns(
            undefined,
            [
                {
                    id: "a",
                    kind: "line",
                    xAxisId: "x0",
                    yAxisId: "y",
                    hidden: false,
                },
            ],
            [],
        );
        // the model named the axis: no name of the app's
        expect(chartDataTable.xName(made, names)).toBeUndefined();
        // a chart from a model: its ids are the app's
        expect(chartDataTable.names(undefined)).toBeNull();
        expect(chartDataTable.xName(made, null)).toBe("x0");
        expect(chartDataTable.xName([], null)).toBeUndefined();
    });
});

describe("chartDataTable.sort, nextSort and header", () => {
    const columns = chartDataTable.columns(["a"], SERIES, AXES);

    it("starts by x, descending on a reversed axis, and reads a non-column sort as by x", () => {
        expect(chartDataTable.sort(undefined, columns, AXES)).toEqual({
            sort: { direction: "ascending" },
            column: -1,
        });
        const reversed = AXES.map((axis) =>
            axis.id === "x" ? { ...axis, reversed: true } : axis,
        );
        expect(chartDataTable.sort(undefined, columns, reversed).sort).toEqual({
            direction: "descending",
        });
        expect(
            chartDataTable.sort(
                { seriesId: "a", direction: "descending" },
                columns,
                AXES,
            ),
        ).toEqual({
            sort: { seriesId: "a", direction: "descending" },
            column: 0,
        });
        expect(
            chartDataTable.sort(
                { seriesId: "h", direction: "descending" },
                columns,
                AXES,
            ),
        ).toEqual({ sort: { direction: "descending" }, column: -1 });
    });

    it("a button asks for its column ascending, then descending", () => {
        const byX = { direction: "ascending" } as const;
        expect(chartDataTable.nextSort(byX, "a")).toEqual({
            seriesId: "a",
            direction: "ascending",
        });
        expect(chartDataTable.nextSort(byX, undefined)).toEqual({
            direction: "descending",
        });
    });

    it("a header shows its column's index, axis and sort", () => {
        const sort = { seriesId: "a", direction: "descending" } as const;
        expect(chartDataTable.header(columns, sort, "a")).toEqual({
            seriesIndex: 1,
            axisId: "y",
            sorted: "descending",
        });
        expect(chartDataTable.header(columns, sort, undefined)).toEqual({
            seriesIndex: undefined,
            axisId: "x",
            sorted: undefined,
        });
    });
});

describe("chartDataTable.joiner and row", () => {
    it("extends the join on appends, joins again on any other change, and builds the rows", () => {
        const data = createChartData();
        data.set("a", { x: f(1, 2), y: f(10, 20) });
        data.set("b", { x: f(2, 3), y: f(-2, -3) });
        const columns = chartDataTable.columns(
            ["a", "b"],
            undefined,
            undefined,
        );
        const joiner = chartDataTable.joiner();
        data.subscribe((_, change) => joiner.heard(change));
        const before = joins.count;
        let joined = joiner.join(data, columns);
        expect(joins.count).toBe(before + 1);
        data.append("a", { x: [4], y: [40] });
        joined = joiner.join(data, columns);
        expect(joins.count).toBe(before + 1);
        expect(joined.join.rowCount).toBe(4);
        const { sort, column } = chartDataTable.sort(undefined, columns, []);
        const order = chartDataTable.order(joined, sort, column);
        expect(chartDataTable.row(joined, order, 1, columns)).toEqual({
            row: 1,
            key: 2,
            cells: [
                { seriesId: "a", index: 1, value: 20 },
                { seriesId: "b", index: 0, value: -2 },
            ],
        });
        expect(chartDataTable.row(joined, order, 3, columns).cells[1]).toEqual({
            seriesId: "b",
            index: undefined,
            value: Number.NaN,
        });
        data.update("a", { x: 5, y: 50 });
        joined = joiner.join(data, columns);
        expect(joins.count).toBe(before + 2);
        // a change the joiner never heard of joins again too
        data.append("b", { x: [6], y: [-6] });
        const deaf = chartDataTable.joiner();
        deaf.join(data, columns);
        data.append("b", { x: [7], y: [-7] });
        deaf.join(data, columns);
        expect(joins.count).toBe(before + 4);
    });
});

describe("chartDataTable: a column per field", () => {
    const data = createChartData();
    data.set("r", {
        x: f(0, 1, 2),
        y: f(30, 10, 40),
        fields: { base: f(10, 20, 0) },
    });
    data.set("a", { x: f(1, 2), y: f(5, 6) });
    const RANGE: SeriesDescriptor[] = [
        { id: "r", kind: "area", xAxisId: "x", yAxisId: "y" },
        { id: "a", kind: "line", xAxisId: "x", yAxisId: "y" },
    ] as SeriesDescriptor[];

    it("follows a series with its fields, on its value axis", () => {
        const columns = chartDataTable.columns(undefined, RANGE, AXES, data);
        expect(
            columns.map((column) => [
                column.seriesId,
                column.field,
                column.valueAxisId,
            ]),
        ).toEqual([
            ["r", undefined, "y"],
            ["r", "base", "y"],
            ["a", undefined, "y"],
        ]);
        // the same columns again: the ones it was given
        expect(
            chartDataTable.columns(undefined, RANGE, AXES, data, columns),
        ).toBe(columns);
    });

    it("shows only the fields the tooltip writes: no column for an OHLC's, a bin's or a stacked base", () => {
        const stored = createChartData();
        stored.set("ohlc", {
            x: f(0, 1),
            y: f(3, 4),
            fields: { open: f(1, 2), high: f(5, 6), low: f(0, 1) },
        });
        stored.set("bins", { x: f(0, 1), y: f(3, 4), fields: { x1: f(1, 2) } });
        stored.set("s", { x: f(0, 1), y: f(3, 4), fields: { base: f(1, 2) } });
        stored.set("b", { x: f(0, 1), y: f(3, 4), fields: { size: f(1, 2) } });
        stored.set("k", { x: f(0, 1), y: f(1, 2), fields: { value: f(9, 8) } });
        const series = [
            { id: "ohlc", kind: "line", xAxisId: "x", yAxisId: "y" },
            { id: "bins", kind: "bar", xAxisId: "x", yAxisId: "y" },
            { id: "s", kind: "area", xAxisId: "x", yAxisId: "y", stack: "t" },
            { id: "b", kind: "scatter", xAxisId: "x", yAxisId: "y" },
            { id: "k", kind: "line", xAxisId: "x", yAxisId: "y" },
        ] as SeriesDescriptor[];
        expect(
            chartDataTable
                .columns(undefined, series, AXES, stored)
                .map((column) => [column.seriesId, column.field]),
        ).toEqual([
            ["ohlc", undefined],
            ["bins", undefined],
            ["s", undefined],
            ["b", undefined],
            ["b", "size"],
            ["k", undefined],
            ["k", "value"],
        ]);
    });

    it("joins a series once and reads each field's cells from its column", () => {
        joins.count = 0;
        const columns = chartDataTable.columns(undefined, RANGE, AXES, data);
        const joined = chartDataTable.joiner().join(data, columns);
        expect(joins.count).toBe(1);
        expect(joined.join.columnCount).toBe(2);
        expect(joined.joinColumns).toEqual([0, 0, 1]);
        const { sort, column } = chartDataTable.sort(
            { seriesId: "r", field: "base", direction: "ascending" },
            columns,
            AXES,
        );
        expect(column).toBe(1);
        const order = chartDataTable.order(joined, sort, column);
        const rows = [0, 1, 2].map((at) =>
            chartDataTable.row(joined, order, at, columns),
        );
        // sorted by the base: 0, 10, 20
        expect(rows.map((row) => row.key)).toEqual([2, 0, 1]);
        expect(rows[0]?.cells).toEqual([
            { seriesId: "r", index: 2, value: 40 },
            { seriesId: "r", field: "base", index: 2, value: 0 },
            { seriesId: "a", index: 1, value: 6 },
        ]);
    });

    it("sorts and heads a field's column by its series and its field", () => {
        const columns = chartDataTable.columns(undefined, RANGE, AXES, data);
        const sort = chartDataTable.nextSort(
            { direction: "ascending" },
            "r",
            "base",
        );
        expect(sort).toEqual({
            seriesId: "r",
            field: "base",
            direction: "ascending",
        });
        expect(chartDataTable.nextSort(sort, "r", "base").direction).toBe(
            "descending",
        );
        expect(chartDataTable.nextSort(sort, "r").field).toBeUndefined();
        expect(chartDataTable.header(columns, sort, "r", "base")).toEqual({
            seriesIndex: 1,
            axisId: "y",
            sorted: "ascending",
        });
        expect(chartDataTable.header(columns, sort, "r").sorted).toBe(
            undefined,
        );
    });
});
