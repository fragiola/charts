// Bars on a time axis (Issue #66, `barInterval`): one bar per calendar interval, as wide as its
// interval (a month, a DST day), placed and joined by its x; a zoom stays a transform.
import { describe, expect, it } from "vitest";
import {
    createChartData,
    type SeriesInput,
} from "../../src/data/create-chart-data.ts";
import { dataExtentOf } from "../../src/data/data-extent-of.ts";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import { pointValues } from "../../src/geometry/tooltip-anchor.ts";
import { pointsInBrush } from "../../src/hit/points-in-brush.ts";
import type {
    AxisJson,
    ChartDocument,
    SeriesJson,
} from "../../src/model/chart-types.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";
import { validateChart } from "../../src/model/validate-chart.ts";
import { chartDataTable } from "../../src/table/chart-data-table.ts";
import { createFakeHost, fakeElement } from "../fixtures/fake-host.ts";
import { drag, wheel } from "../fixtures/shapes-chart.ts";

const HOUR = 3_600_000;
/** No insets: the plot is the fake element, 1000 × 400. */
const INSETS = { top: 0, bottom: 0, start: 0, end: 0 };
const column = (...values: number[]) => Float64Array.from(values);
const months = (...indexes: number[]) =>
    column(...indexes.map((month) => Date.UTC(2026, month, 1)));

function chart(document: ChartDocument, values: Record<string, SeriesInput>) {
    const data = createChartData();
    const model = createChartModel(document, { extentOf: dataExtentOf(data) });
    for (const [id, series] of Object.entries(values)) {
        expect(data.set(id, series).ok).toBe(true);
    }
    const fake = createFakeHost();
    const engine = createChartEngine({ model, data, host: fake.host });
    engine.adapter.setLayout({ insets: INSETS });
    const element = fakeElement();
    engine.adapter.attach(element);
    const series = (id: string) => {
        const view = engine
            .get("view")
            .series.find((entry) => entry.seriesId === id);
        if (!view) throw new Error(`no series ${id}`);
        return view;
    };
    return { data, model, engine, series, fake, element };
}

function monthly(
    x: Partial<AxisJson> = {},
    series: SeriesJson[] = [
        { id: "a", kind: "bar", xAxisId: "x", yAxisId: "y" },
    ],
): ChartDocument {
    return {
        version: 1,
        timeZone: "UTC",
        axes: [
            {
                id: "x",
                dimension: "x",
                scale: "time",
                barInterval: "month",
                ...x,
            },
            { id: "y", dimension: "y", scale: "linear" },
        ],
        series,
    };
}

describe("bars on a time axis", () => {
    it("are as wide as their months, and the axis reaches the end of the last one", () => {
        // mid-month values: each bar spans its whole month
        const x = column(
            Date.UTC(2026, 0, 15),
            Date.UTC(2026, 1, 15),
            Date.UTC(2026, 2, 15),
        );
        const { series, engine } = chart(monthly({ bandPadding: 0 }), {
            a: { x, y: column(3, 5, 4) },
        });
        const view = engine.get("view");
        expect(view.axisBy.x?.domain).toEqual([
            Date.UTC(2026, 0, 1),
            Date.UTC(2026, 3, 1),
        ]);
        expect(view.axisBy.x?.barInterval).toBe("month");
        const bars = series("a").bars;
        expect(series("a").barInterval).toBe("month");
        expect(bars.map((bar) => bar.index)).toEqual([0, 1, 2]);
        // January 31 days, February 28, March 31: 90 days over 1000 px
        const px = 1000 / 90;
        expect(bars.map((bar) => bar.width)).toEqual(
            [31, 28, 31].map((days) => expect.closeTo(days * px, 6)),
        );
        expect(bars[1]?.x).toBeCloseTo(31 * px, 6);
        // the bars touch with no padding, from the axis' start
        expect(bars[0]?.x).toBeCloseTo(0, 6);
    });

    it("keep the axis' padding, bar gap and bar mode", () => {
        const x = months(0, 1);
        const doc = monthly({ bandPadding: 0.5, barGap: 0 }, [
            { id: "a", kind: "bar", xAxisId: "x", yAxisId: "y" },
            { id: "b", kind: "bar", xAxisId: "x", yAxisId: "y" },
        ]);
        const { series } = chart(doc, {
            a: { x, y: column(1, 2) },
            b: { x, y: column(3, 4) },
        });
        const px = 1000 / 59;
        const [a0] = series("a").bars;
        const [b0] = series("b").bars;
        // half of January's 31 days is padding, a quarter on each side; two slots side by side
        expect(a0?.x).toBeCloseTo(31 * 0.25 * px, 6);
        expect(a0?.width).toBeCloseTo(31 * 0.25 * px, 6);
        expect(b0?.x).toBeCloseTo(31 * 0.5 * px, 6);
        const stacked = chart(
            monthly(
                { barMode: "stacked", bandPadding: 0 },
                doc.series as SeriesJson[],
            ),
            { a: { x, y: column(1, 2) }, b: { x, y: column(3, 4) } },
        );
        const [s0] = stacked.series("b").bars;
        const [t0] = stacked.series("a").bars;
        expect(s0?.x).toBeCloseTo(t0?.x as number, 6);
        expect(s0?.width).toBeCloseTo(31 * px, 6);
        expect(s0?.y).toBeLessThan(t0?.y as number);
    });

    it("are 23 and 25 hours wide on the DST days of an IANA zone", () => {
        const zone = "America/New_York";
        // noon each day, from Saturday 2026-03-07 to Monday 2026-03-09
        const x = column(
            Date.UTC(2026, 2, 7, 17),
            Date.UTC(2026, 2, 8, 16),
            Date.UTC(2026, 2, 9, 16),
        );
        const { series, engine } = chart(
            {
                ...monthly({ barInterval: "day", bandPadding: 0 }),
                timeZone: zone,
            },
            { a: { x, y: column(1, 2, 3) } },
        );
        const domain = engine.get("view").axisBy.x?.domain as [number, number];
        const px = 1000 / (domain[1] - domain[0]);
        const widths = series("a").bars.map((bar) => bar.width / px);
        expect(widths).toEqual([
            expect.closeTo(24 * HOUR, 0),
            expect.closeTo(23 * HOUR, 0),
            expect.closeTo(24 * HOUR, 0),
        ]);
        const autumn = chart(
            {
                ...monthly({ barInterval: "day", bandPadding: 0 }),
                timeZone: zone,
            },
            { a: { x: column(Date.UTC(2026, 10, 1, 17)), y: column(1) } },
        );
        const [bar] = autumn.series("a").bars;
        const shown = autumn.engine.get("view").axisBy.x?.domain as [
            number,
            number,
        ];
        expect(shown[1] - shown[0]).toBe(25 * HOUR);
        expect(bar?.width).toBeCloseTo(1000, 6);
    });

    it("are hovered, listed and tabled by x beside a line", () => {
        const doc = monthly({ bandPadding: 0.2 }, [
            { id: "a", kind: "bar", xAxisId: "x", yAxisId: "y" },
            { id: "l", kind: "line", xAxisId: "x", yAxisId: "y" },
        ]);
        // the line's points are mid-month; the bars' on the first
        const { engine, series, data, model } = chart(doc, {
            a: { x: months(0, 1, 2), y: column(3, 5, 4) },
            l: {
                x: column(
                    Date.UTC(2026, 0, 16),
                    Date.UTC(2026, 1, 14),
                    Date.UTC(2026, 2, 16),
                ),
                y: column(1, 2, 3),
            },
        });
        const bar = series("a").bars[1];
        if (!bar) throw new Error("no bar");
        engine.run("hover-at", { x: bar.x + 2, y: 399 });
        const target = engine.get("hover")?.target;
        expect(target).toMatchObject({ seriesId: "a", index: 1 });
        expect(target?.x).toBe(Date.UTC(2026, 1, 1));
        // the tooltip's place is the bar's x, not its index
        expect(pointValues(target as never, series("a")).along).toBe(
            Date.UTC(2026, 1, 1),
        );
        expect(
            engine.get("hover-points").map((point) => point.seriesId),
        ).toEqual(["a", "l"]);
        // the pointer in March, past the last bar's x: the March bar is listed
        const march = series("a").bars[2];
        engine.run("hover-at", {
            x: (march?.x ?? 0) + (march?.width ?? 0) + 5,
            y: 10,
        });
        expect(
            engine
                .get("hover-points")
                .filter((point) => point.seriesId === "a")
                .map((point) => point.index),
        ).toEqual([2]);
        // the table joins the bars on their x
        const state = model.get("chart-state");
        const columns = chartDataTable.columns(
            undefined,
            state.series,
            state.axes,
            data,
        );
        expect(columns[0]?.byIndex).toBe(false);
        const join = chartDataTable.joiner().join(data, columns).join;
        expect(Array.from(join.keys)).toEqual([
            Date.UTC(2026, 0, 1),
            Date.UTC(2026, 0, 16),
            Date.UTC(2026, 1, 1),
            Date.UTC(2026, 1, 14),
            Date.UTC(2026, 2, 1),
            Date.UTC(2026, 2, 16),
        ]);
        // the brush holds the bars whose x is in its range
        expect(
            pointsInBrush(state, data, {
                ranges: [
                    {
                        axisId: "x",
                        range: [Date.UTC(2026, 0, 20), Date.UTC(2026, 2, 10)],
                    },
                ],
            }),
        ).toEqual([
            { seriesId: "a", index: 1 },
            { seriesId: "a", index: 2 },
            { seriesId: "l", index: 1 },
        ]);
    });

    it("keep their rectangles and buffers through a zoom and a pan: no layout runs", () => {
        const x = Float64Array.from({ length: 36 }, (_, i) =>
            Date.UTC(2024, i, 1),
        );
        const { engine, element, fake } = chart(monthly(), {
            a: { x, y: x.map((_, i) => 1 + (i % 7)) },
        });
        const before = engine.get("view");
        const buffers = before.series[0]?.buffers;
        const runs = engine.get("view-stats").layoutRuns;
        wheel(engine, element, fake);
        drag(element, fake);
        const after = engine.get("view");
        expect(after.axisBy.x?.zoomed).toBe(true);
        expect(after.axisBy.x?.domain).not.toEqual(before.axisBy.x?.domain);
        expect(after.series[0]?.buffers).toBe(buffers);
        expect(after.series[0]?.transform).not.toBe(
            before.series[0]?.transform,
        );
        // the zoomed bars are the same rectangles through the new transform
        expect(after.series[0]?.bars.length).toBe(36);
        expect(engine.get("view-stats").layoutRuns).toBe(runs);
    });

    it("draw a floating bar from its base and a rule from the bars' zero", () => {
        const doc = monthly({}, [
            { id: "f", kind: "bar", xAxisId: "x", yAxisId: "y" },
            { id: "r", kind: "rule", xAxisId: "x", yAxisId: "y" },
        ]);
        const { series, engine } = chart(doc, {
            f: {
                x: months(0, 1),
                y: column(30, 20),
                fields: { base: column(10, 25) },
            },
            r: { x: months(0, 1), y: column(15, 35) },
        });
        const y = engine.get("view").axisBy.y?.scale;
        if (!y || y.kind === "band") throw new Error("no y");
        const [first, second] = series("f").bars;
        expect(first?.base).toBe(10);
        expect(first?.y).toBeCloseTo(y.map(30), 6);
        expect((first?.y ?? 0) + (first?.height ?? 0)).toBeCloseTo(
            y.map(10),
            6,
        );
        expect(second?.y).toBeCloseTo(y.map(25), 6);
        // the rule stands on zero, at its x
        const rule = series("r");
        expect(rule.base[1]).toBeCloseTo(y.map(0), 4);
        expect(rule.points[1]).toBeCloseTo(y.map(15), 4);
    });

    it("lie along y when their y axis has the interval", () => {
        const { series } = chart(
            {
                version: 1,
                timeZone: "UTC",
                axes: [
                    { id: "x", dimension: "x", scale: "linear" },
                    {
                        id: "y",
                        dimension: "y",
                        scale: "time",
                        barInterval: "year",
                        bandPadding: 0,
                    },
                ],
                series: [{ id: "a", kind: "bar", xAxisId: "x", yAxisId: "y" }],
            },
            {
                a: {
                    x: column(5, 7),
                    y: column(Date.UTC(2024, 5, 1), Date.UTC(2025, 5, 1)),
                },
            },
        );
        const a = series("a");
        expect(a.orientation).toBe("horizontal");
        // 2024 is a leap year: 366 of 731 days
        expect(a.bars[0]?.height).toBeCloseTo((400 * 366) / 731, 6);
        expect(a.bars[1]?.height).toBeCloseTo((400 * 365) / 731, 6);
    });

    it("lying along y and sorted along it, are listed by their interval on hover", () => {
        const data = createChartData();
        const model = createChartModel(
            {
                version: 1,
                timeZone: "UTC",
                axes: [
                    { id: "x", dimension: "x", scale: "linear" },
                    {
                        id: "y",
                        dimension: "y",
                        scale: "time",
                        barInterval: "year",
                    },
                ],
                series: [
                    { id: "a", kind: "bar", xAxisId: "x", yAxisId: "y" },
                    { id: "b", kind: "bar", xAxisId: "x", yAxisId: "y" },
                ],
            },
            { extentOf: dataExtentOf(data) },
        );
        const years = (...list: number[]) =>
            column(...list.map((year) => Date.UTC(year, 5, 1)));
        data.set(
            "a",
            { x: column(5, 7), y: years(2024, 2025) },
            { sorted: "y" },
        );
        data.set(
            "b",
            { x: column(1, 2, 3), y: years(2023, 2024, 2025) },
            { sorted: "y" },
        );
        const fake = createFakeHost();
        const engine = createChartEngine({ model, data, host: fake.host });
        engine.adapter.setLayout({ insets: INSETS });
        engine.adapter.attach(fakeElement());
        const bar = engine
            .get("view")
            .series.find((entry) => entry.seriesId === "a")?.bars[1];
        if (!bar) throw new Error("no bar");
        engine.run("hover-at", { x: bar.x + 1, y: bar.y + bar.height / 2 });
        expect(engine.get("hover")?.target).toMatchObject({
            seriesId: "a",
            index: 1,
        });
        expect(
            engine
                .get("hover-points")
                .map((point) => [point.seriesId, point.index]),
        ).toEqual([
            ["a", 1],
            ["b", 2],
        ]);
    });

    it("stay sideways on a band y axis when the time x axis has an interval (an x-range)", () => {
        const { series } = chart(
            {
                version: 1,
                timeZone: "UTC",
                axes: [
                    {
                        id: "x",
                        dimension: "x",
                        scale: "time",
                        barInterval: "day",
                    },
                    {
                        id: "y",
                        dimension: "y",
                        scale: "band",
                        categories: ["design", "build"],
                    },
                ],
                series: [{ id: "a", kind: "bar", xAxisId: "x", yAxisId: "y" }],
            },
            {
                a: {
                    x: column(Date.UTC(2026, 0, 5), Date.UTC(2026, 0, 9)),
                    y: column(0, 1),
                },
            },
        );
        const a = series("a");
        expect(a.orientation).toBe("horizontal");
        expect(a.bars).toHaveLength(2);
    });

    it("is a time axis' option only", () => {
        expect(
            validateChart({
                version: 1,
                axes: [
                    {
                        id: "x",
                        dimension: "x",
                        scale: "linear",
                        barInterval: "day",
                    },
                ],
                series: [],
            }),
        ).toEqual([
            {
                path: "/axes/0/barInterval",
                message: "is read by a time axis only",
            },
        ]);
        const { model } = chart(monthly(), {
            a: { x: months(0), y: column(1) },
        });
        expect(
            model.check("axis.set", { axisId: "x", scale: "linear" }),
        ).toMatchObject({ ok: false, error: { code: "refused" } });
        expect(
            model.run("axis.set", { axisId: "x", barInterval: "week" }).ok,
        ).toBe(true);
    });
});
