// The annotations as drawn (Issue #64): `view.annotations` places each one from the axes' maps,
// at rest and zoomed, with no layout run by a viewport step; `inPlot` says whether it shows;
// a reversed axis mirrors it; `extent: true` widens its axis.
import { describe, expect, it } from "vitest";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { dataExtentOf } from "../../src/data/data-extent-of.ts";
import { setBarSource } from "../../src/engine/bar-anchor.ts";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import type { ChartView } from "../../src/engine/engine-types.ts";
import { pointPixels } from "../../src/engine/point-pixels.ts";
import type {
    Annotation,
    AxisDescriptor,
    ChartDocument,
} from "../../src/model/chart-types.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";
import { createFakeHost, fakeElement } from "../fixtures/fake-host.ts";

/** element 1000 × 400, plot x 50..990 (940 px), y 10..370 (360 px) */
const INSETS = { top: 10, bottom: 30, start: 50, end: 10 };

type Axis = Omit<AxisDescriptor, "id" | "dimension">;

/** x 0..100 and y 0..10 (explicit extents), a line and bars over a band axis beside them. */
function chart(
    annotations: readonly Annotation[],
    options: { x?: Axis; y?: Axis; direction?: "ltr" | "rtl" } = {},
) {
    const data = createChartData();
    const document: ChartDocument = {
        version: 1,
        axes: [
            {
                id: "x",
                dimension: "x",
                scale: "linear",
                extent: [0, 100],
                ...options.x,
            },
            {
                id: "y",
                dimension: "y",
                scale: "linear",
                extent: [0, 10],
                ...options.y,
            },
        ],
        series: [{ id: "a", kind: "line", xAxisId: "x", yAxisId: "y" }],
        annotations,
    };
    const model = createChartModel(document, { data });
    data.set("a", { x: [0, 25, 50, 75, 100], y: [0, 2, 4, 6, 8] });
    const fake = createFakeHost();
    const engine = createChartEngine({ model, data, host: fake.host });
    engine.adapter.setLayout({
        insets: INSETS,
        direction: options.direction ?? "ltr",
    });
    engine.adapter.attach(fakeElement());
    return { model, data, engine };
}

const LINE_X = { id: "event", kind: "line", axisId: "x", value: 25 } as const;
const LINE_Y = { id: "target", kind: "line", axisId: "y", value: 5 } as const;
const BAND = {
    id: "forecast",
    kind: "band",
    ranges: [{ axisId: "x", range: [75, 50] }],
} as const;
const REGION = {
    id: "region",
    kind: "band",
    ranges: [
        { axisId: "x", range: [25, 50] },
        { axisId: "y", range: [5, 10] },
    ],
} as const;
const NOTE = { id: "note", kind: "point", values: { x: 50, y: 5 } } as const;
const PINNED = { id: "pinned", kind: "point", at: { seriesId: "a", index: 1 } };

describe("view.annotations", () => {
    it("places lines, bands, regions and points in pixels at rest", () => {
        const { engine } = chart([
            LINE_X,
            LINE_Y,
            BAND,
            REGION,
            NOTE,
            PINNED as Annotation,
        ]);
        const [event, target, forecast, region, note, pinned] =
            engine.get("view").annotations;
        expect(event).toMatchObject({
            annotationId: "event",
            kind: "line",
            dimension: "x",
            x1: 285,
            x2: 285,
            y1: 10,
            y2: 370,
            inPlot: true,
            label: { x: 285, y: 10 },
        });
        expect(event?.annotation).toEqual(LINE_X);
        expect(target).toMatchObject({
            kind: "line",
            dimension: "y",
            x1: 50,
            x2: 990,
            y1: 190,
            y2: 190,
            label: { x: 990, y: 190 },
        });
        // the range in either order, across the plot's height
        expect(forecast).toMatchObject({
            kind: "band",
            x: 520,
            width: 235,
            y: 10,
            height: 360,
            inPlot: true,
            label: { x: 520, y: 10 },
        });
        expect(region).toMatchObject({
            x: 285,
            width: 235,
            y: 10,
            height: 180,
        });
        expect(note).toMatchObject({
            kind: "point",
            x: 520,
            y: 190,
            inPlot: true,
        });
        // at a point of a series: its drawn pixels (x 25, y 2)
        expect(pinned).toMatchObject({ kind: "point", x: 285, y: 298 });
        // the same array while nothing changes
        engine.run("hover-at", { x: 300, y: 100 });
        expect(engine.get("view").annotations).toBe(
            engine.get("view").annotations,
        );
    });

    it("follows a zoom and a pan with no layout; inPlot is false when panned away", () => {
        const { engine, model } = chart([LINE_X, BAND, NOTE]);
        engine.get("view");
        const runs = engine.get("view-stats").layoutRuns;
        model.run("viewport.zoom", { axisId: "x", domain: [0, 50] });
        const zoomed = engine.get("view").annotations;
        expect(zoomed[0]).toMatchObject({ x1: 520, inPlot: true });
        // the band runs past the plot: cut at its edge, still showing at the edge
        expect(zoomed[1]).toMatchObject({ x: 990, width: 0, inPlot: true });
        expect(zoomed[2]).toMatchObject({ x: 990, inPlot: true });
        model.run("viewport.zoom", { axisId: "x", domain: [0, 20] });
        const away = engine.get("view").annotations;
        // its pixel past the plot, kept as it is
        expect(away[0]).toMatchObject({ inPlot: false });
        expect((away[0] as { x1: number }).x1).toBeGreaterThan(990);
        expect(away[1]).toMatchObject({ inPlot: false, width: 0 });
        expect(away[2]).toMatchObject({ inPlot: false });
        expect(engine.get("view-stats").layoutRuns).toBe(runs);
    });

    it("mirrors on a reversed axis and in a right-to-left page", () => {
        const reversed = chart([LINE_X, BAND, LINE_Y], {
            x: { scale: "linear", reversed: true },
            y: { scale: "linear", reversed: true },
        }).engine.get("view").annotations;
        expect(reversed[0]).toMatchObject({ x1: 755 });
        expect(reversed[1]).toMatchObject({ x: 285, width: 235 });
        expect(reversed[2]).toMatchObject({ y1: 190 });
        const rtl = chart([LINE_X, BAND, LINE_Y], {
            direction: "rtl",
        }).engine.get("view").annotations;
        // the plot is 10..950 and x runs right to left
        expect(rtl[0]).toMatchObject({ x1: 715 });
        // a band's label at its right corner, a horizontal line's at the left end
        expect(rtl[1]?.label).toEqual({ x: 480, y: 10 });
        expect(rtl[2]?.label).toEqual({ x: 10, y: 190 });
    });

    it("leaves out what has no place: a value a log axis cannot show, a hidden series' point", () => {
        const { engine, model } = chart(
            [{ ...LINE_Y, value: -1 }, PINNED as Annotation, LINE_X],
            { y: { scale: "log", extent: [1, 100] } },
        );
        expect(
            engine.get("view").annotations.map((entry) => entry.annotationId),
        ).toEqual(["pinned", "event"]);
        model.run("series.hide", { seriesId: "a" });
        expect(
            engine.get("view").annotations.map((entry) => entry.annotationId),
        ).toEqual(["event"]);
    });

    it("a point note at a series' point follows its data", () => {
        const { engine, data } = chart([PINNED as Annotation]);
        expect(engine.get("view").annotations[0]).toMatchObject({ y: 298 });
        data.set("a", { x: [0, 25], y: [0, 6] });
        expect(engine.get("view").annotations[0]).toMatchObject({ y: 154 });
        data.set("a", { x: [0], y: [0] });
        expect(engine.get("view").annotations).toEqual([]);
    });

    it("a point note at a bar sits on the bar's anchor through zoom steps, mapping one bar", () => {
        const data = createChartData();
        const model = createChartModel(
            {
                version: 1,
                axes: [
                    {
                        id: "x",
                        dimension: "x",
                        scale: "band",
                        categories: ["a", "b", "c", "d"],
                    },
                    {
                        id: "y",
                        dimension: "y",
                        scale: "linear",
                        extent: [0, 10],
                    },
                ],
                series: [{ id: "s", kind: "bar", xAxisId: "x", yAxisId: "y" }],
                annotations: [
                    { id: "n", kind: "point", at: { seriesId: "s", index: 2 } },
                ],
            },
            { data },
        );
        data.set("s", { x: [0, 1, 2, 3], y: [1, 2, 6, 4] });
        const fake = createFakeHost();
        const engine = createChartEngine({ model, data, host: fake.host });
        engine.adapter.setLayout({ insets: INSETS, direction: "ltr" });
        engine.adapter.attach(fakeElement());
        for (const domain of [
            [0, 3],
            [1, 3],
            [1.5, 3.5],
        ] as const) {
            model.run("viewport.zoom", { axisId: "x", domain: [...domain] });
            const view = engine.get("view");
            const bar = view.series[0]?.bars.find((entry) => entry.index === 2);
            expect(view.annotations[0]).toMatchObject({
                x: bar?.anchorX,
                y: bar?.anchorY,
            });
        }
        // the point's pixels come from that one bar: the series' mapped bars are never read
        const view = engine.get("view");
        const drawn = {
            seriesId: "s",
            kind: "bar",
            get bars(): never {
                throw new Error("read every bar");
            },
        };
        setBarSource(drawn, {
            rects: [
                {
                    seriesId: "s",
                    index: 2,
                    value: 6,
                    x: 2,
                    y: 0,
                    width: 1,
                    height: 6,
                    anchorX: 2.5,
                    anchorY: 6,
                },
            ],
            transform: {
                x: { map: (value: number) => value * 10 },
                y: { map: (value: number) => value * 100 },
            } as never,
        });
        const stored = data.get("s");
        if (!stored) throw new Error("no data");
        expect(
            pointPixels(
                { ...view, series: [drawn] } as unknown as ChartView,
                { id: "s", xAxisId: "x", yAxisId: "y" },
                stored,
                2,
            ),
        ).toEqual({ px: 25, py: 600 });
    });

    it("lists the annotations in the summary", () => {
        const { engine } = chart([LINE_X, NOTE]);
        expect(engine.get("summary").annotations).toEqual([LINE_X, NOTE]);
    });
});

describe("an annotation's extent", () => {
    it("widens its axis when it says extent: true, never otherwise", () => {
        const data = createChartData();
        data.set("a", { x: [0, 10], y: [2, 4] });
        const state = (annotations: readonly Annotation[]) =>
            createChartModel({
                version: 1,
                axes: [
                    { id: "x", dimension: "x", scale: "linear" },
                    { id: "y", dimension: "y", scale: "linear" },
                    { id: "log", dimension: "y", scale: "log" },
                ],
                series: [
                    { id: "a", kind: "line", xAxisId: "x", yAxisId: "y" },
                    { id: "b", kind: "line", xAxisId: "x", yAxisId: "log" },
                ],
                annotations,
            }).get("chart-state");
        data.set("b", { x: [0, 10], y: [10, 100] });
        const extentOf = dataExtentOf(data);
        expect(extentOf("y", state([{ ...LINE_Y, value: 9 }]))).toEqual([2, 4]);
        expect(
            extentOf("y", state([{ ...LINE_Y, value: 9, extent: true }])),
        ).toEqual([2, 9]);
        expect(
            extentOf(
                "x",
                state([
                    {
                        id: "b",
                        kind: "band",
                        ranges: [{ axisId: "x", range: [-5, 3] }],
                        extent: true,
                    },
                ]),
            ),
        ).toEqual([-5, 10]);
        expect(
            extentOf(
                "y",
                state([
                    {
                        id: "n",
                        kind: "point",
                        values: { x: 20, y: 1 },
                        extent: true,
                    },
                ]),
            ),
        ).toEqual([1, 4]);
        // a log axis takes only the values above zero
        expect(
            extentOf(
                "log",
                state([
                    {
                        id: "l",
                        kind: "line",
                        axisId: "log",
                        value: 0,
                        extent: true,
                    },
                    {
                        id: "m",
                        kind: "line",
                        axisId: "log",
                        value: 1000,
                        extent: true,
                    },
                ]),
            ),
        ).toEqual([10, 1000]);
    });
});
