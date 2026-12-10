// `exportCsv`: the data table's rows as CSV. Several series joined on x, the fields a series
// shows as columns of their own, times in ISO 8601 with the axis zone's offset, band categories,
// quoting, and the app's headers and values.
import { describe, expect, it } from "vitest";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { exportCsv } from "../../src/export/export-csv.ts";
import type {
    AxisDescriptor,
    SeriesDescriptor,
} from "../../src/model/chart-types.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";

const f = (...values: number[]) => Float64Array.from(values);

function chart(
    axes: Partial<AxisDescriptor>[],
    series: Partial<SeriesDescriptor>[],
    timeZone?: string,
) {
    const model = createChartModel({
        version: 1,
        ...(timeZone ? { timeZone } : {}),
        axes: axes as AxisDescriptor[],
        series: series as SeriesDescriptor[],
    });
    return { model, data: createChartData() };
}

const LINEAR = [
    { id: "x", dimension: "x", scale: "linear" },
    { id: "y", dimension: "y", scale: "linear" },
] as const;

describe("exportCsv", () => {
    it("joins several series on x, a row per x, an empty cell where one has no point", () => {
        const { model, data } = chart(
            [...LINEAR],
            [
                { id: "a", kind: "line", xAxisId: "x", yAxisId: "y" },
                { id: "b", kind: "line", xAxisId: "x", yAxisId: "y" },
            ],
        );
        data.set("a", { x: f(1, 2, 3), y: f(10, 20, 30) });
        data.set("b", { x: f(2, 4), y: f(0.5, -1.25) });
        expect(exportCsv(model, data)).toBe(
            "x,a,b\r\n1,10,\r\n2,20,0.5\r\n3,30,\r\n4,,-1.25\r\n",
        );
    });

    it("writes the fields a series shows after its values, and only those", () => {
        const { model, data } = chart(
            [...LINEAR],
            [
                { id: "range", kind: "area", xAxisId: "x", yAxisId: "y" },
                { id: "ohlc", kind: "line", xAxisId: "x", yAxisId: "y" },
            ],
        );
        data.set("range", {
            x: f(1, 2),
            y: f(5, 6),
            fields: { base: f(1, 2) },
        });
        // an OHLC's stored fields are no column (the tooltip does not show them)
        data.set("ohlc", {
            x: f(1, 2),
            y: f(7, 8),
            fields: { open: f(1, 1), high: f(9, 9) },
        });
        expect(exportCsv(model, data)).toBe(
            "x,range,range.base,ohlc\r\n1,5,1,7\r\n2,6,2,8\r\n",
        );
    });

    it("writes a time as ISO 8601 with its axis zone's offset, across a DST change", () => {
        const { model, data } = chart(
            [
                {
                    id: "t",
                    dimension: "x",
                    scale: "time",
                    timeZone: "Europe/Lisbon",
                },
                { id: "y", dimension: "y", scale: "linear" },
            ],
            [{ id: "s", kind: "line", xAxisId: "t", yAxisId: "y" }],
            "UTC",
        );
        data.set("s", {
            x: f(
                Date.UTC(2025, 2, 30, 0, 30),
                Date.UTC(2025, 2, 30, 1, 30, 0, 250),
            ),
            y: f(1, 2),
        });
        expect(exportCsv(model, data)).toBe(
            "t,s\r\n2025-03-30T00:30:00+00:00,1\r\n2025-03-30T02:30:00.250+01:00,2\r\n",
        );
    });

    it("takes the chart's zone for an axis with none", () => {
        const { model, data } = chart(
            [
                { id: "t", dimension: "x", scale: "time" },
                { id: "y", dimension: "y", scale: "linear" },
            ],
            [{ id: "s", kind: "line", xAxisId: "t", yAxisId: "y" }],
            "America/Sao_Paulo",
        );
        data.set("s", { x: f(Date.UTC(2025, 0, 6)), y: f(3) });
        expect(exportCsv(model, data)).toBe(
            "t,s\r\n2025-01-05T21:00:00-03:00,3\r\n",
        );
    });

    it("writes a band axis' categories, for bars joined on them", () => {
        const { model, data } = chart(
            [
                {
                    id: "month",
                    dimension: "x",
                    scale: "band",
                    categories: ["jan", "feb"],
                },
                { id: "y", dimension: "y", scale: "linear" },
            ],
            [{ id: "sales", kind: "bar", xAxisId: "month", yAxisId: "y" }],
        );
        data.set("sales", { x: f(0, 1), y: f(4, 5) });
        expect(exportCsv(model, data)).toBe(
            "month,sales\r\njan,4\r\nfeb,5\r\n",
        );
    });

    it("quotes a field with a comma, a quote or a line break, doubling its quotes", () => {
        const { model, data } = chart(
            [
                {
                    id: "who",
                    dimension: "x",
                    scale: "band",
                    categories: ['say "hi"', "a,b", "line\nbreak"],
                },
                { id: "y", dimension: "y", scale: "linear" },
            ],
            [{ id: "n", kind: "bar", xAxisId: "who", yAxisId: "y" }],
        );
        data.set("n", { x: f(0, 1, 2), y: f(1, 2, 3) });
        expect(exportCsv(model, data)).toBe(
            'who,n\r\n"say ""hi""",1\r\n"a,b",2\r\n"line\nbreak",3\r\n',
        );
    });

    it("takes the app's headers, values and series", () => {
        const { model, data } = chart(
            [...LINEAR],
            [
                { id: "a", kind: "line", xAxisId: "x", yAxisId: "y" },
                { id: "b", kind: "line", xAxisId: "x", yAxisId: "y" },
            ],
        );
        data.set("a", { x: f(1), y: f(0.123) });
        data.set("b", { x: f(1), y: f(2) });
        const csv = exportCsv(model, data, {
            seriesIds: ["b"],
            header: (column) =>
                column.seriesId === undefined ? "When, exactly" : "Value",
            value: (value, column, written) =>
                column.seriesId === undefined ? written : value.toFixed(1),
        });
        expect(csv).toBe('"When, exactly",Value\r\n1,2.0\r\n');
    });
});
