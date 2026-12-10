// Bubbles (Epic #62, Issue #59): a scatter whose data has `fields.size` draws each point with an
// area proportional to its size, on one square-root scale over `[0, max |size|]` shared by every
// sized series of the chart (hidden ones counted), mapped to each series' `sizeRange` in pixels.
// Hover, keyboard, tooltip and table read the size.
import { describe, expect, it } from "vitest";
import {
    createChartData,
    type SeriesInput,
} from "../../src/data/create-chart-data.ts";
import { createDataTable } from "../../src/data/create-data-table.ts";
import { dataExtentOf } from "../../src/data/data-extent-of.ts";
import { fillChartData } from "../../src/defaults/fill-chart-data.ts";
import { inferChart } from "../../src/defaults/infer-chart.ts";
import { validateChartSpec } from "../../src/defaults/validate-chart-spec.ts";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import { drawnPoints } from "../../src/geometry/drawn-points.ts";
import { placeTooltip } from "../../src/geometry/place-tooltip.ts";
import {
    pointValues,
    tooltipAnchor,
} from "../../src/geometry/tooltip-anchor.ts";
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

const BUBBLES = (
    series: ChartDocument["series"] = [
        { id: "a", kind: "scatter", xAxisId: "x", yAxisId: "y" },
        { id: "b", kind: "scatter", xAxisId: "x", yAxisId: "y" },
    ],
): ChartDocument => ({
    version: 1,
    axes: [
        { id: "x", dimension: "x", scale: "linear", extent: [0, 10] },
        { id: "y", dimension: "y", scale: "linear", extent: [0, 10] },
    ],
    series,
});

const VALUES: Record<string, SeriesInput> = {
    a: {
        x: column(1, 5, 9, 3),
        y: column(1, 5, 9, 7),
        fields: { size: column(100, 25, 0, Number.NaN) },
    },
    b: {
        x: column(2, 8),
        y: column(8, 2),
        fields: { size: column(400, -4) },
    },
};

function chart(
    document: ChartDocument,
    values: Record<string, SeriesInput> = VALUES,
) {
    const data = createChartData();
    const model = createChartModel(document, {
        extentOf: dataExtentOf(data),
        data,
    });
    for (const [id, series] of Object.entries(values)) {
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

/** The pixels of a point of the 0–10 × 0–10 chart: x 100 px a unit, y 40 px a unit, up. */
const at = (x: number, y: number) => ({ x: x * 100, y: 400 - y * 40 });

describe("a sized scatter's view", () => {
    it("has a radius per point on the square-root scale, 0 where it draws no point", () => {
        const { series } = chart(BUBBLES());
        const a = series("a");
        expect(a.sizeRange).toEqual([2, 24]);
        // max |size| is 400 (b's): √(100 / 400) is ½, √(25 / 400) a quarter
        expect([...(a.radii ?? [])]).toEqual([13, 7.5, 0, 0]);
        expect([...(series("b").radii ?? [])]).toEqual([24, 0]);
        // the circle run's r column is the radii, in pixels
        const run = a.buffers.runs[0];
        expect(run?.kind === "circle" && run.r).toBe(a.radii);
    });

    it("leaves a scatter without sizes as it was: no radii, the look's radius", () => {
        const { series } = chart(
            BUBBLES([{ id: "p", kind: "scatter", xAxisId: "x", yAxisId: "y" }]),
            { p: { x: column(1, 2), y: column(1, 2) } },
        );
        const p = series("p");
        expect(p.sizeRange).toBeUndefined();
        expect(p.radii).toBeUndefined();
        const run = p.buffers.runs[0];
        expect(run?.kind === "circle" && run.r).toBe(0);
    });

    it("shares the scale between sized series: hiding one does not rescale the other", () => {
        const { model, series, engine } = chart(BUBBLES());
        const before = [...(series("a").radii ?? [])];
        model.run("series.hide", { seriesId: "b" });
        expect(
            engine.get("view").series.map((entry) => entry.seriesId),
        ).toEqual(["a"]);
        expect([...(series("a").radii ?? [])]).toEqual(before);
        // a new top on another series rescales it
        model.run("series.show", { seriesId: "b" });
        expect(series("a").radii?.[0]).toBe(13);
    });

    it("maps to the series' own sizeRange, set by series.set and removed by null", () => {
        const { model, series } = chart(BUBBLES());
        expect(
            model.run("series.set", { seriesId: "a", sizeRange: [4, 44] }).ok,
        ).toBe(true);
        expect([...(series("a").radii ?? [])]).toEqual([24, 14, 0, 0]);
        // b keeps its own bounds on the same scale
        expect(series("b").radii?.[0]).toBe(24);
        model.run("series.set", { seriesId: "a", sizeRange: null });
        expect(series("a").sizeRange).toEqual([2, 24]);
        // a range that is not ascending is refused, and so is a negative radius
        expect(
            model.run("series.set", { seriesId: "a", sizeRange: [10, 2] }).ok,
        ).toBe(false);
        expect(
            model.check("series.set", { seriesId: "a", sizeRange: [-1, 2] }).ok,
        ).toBe(false);
        expect(
            validateChart(
                BUBBLES([
                    {
                        id: "a",
                        kind: "scatter",
                        xAxisId: "x",
                        yAxisId: "y",
                        sizeRange: [8, 4],
                    },
                ]),
            ).map((issue) => issue.path),
        ).toEqual(["/series/0/sizeRange"]);
    });

    it("keeps its buffers and radii through a zoom: no layout", () => {
        const { model, engine, series } = chart(BUBBLES());
        const { buffers, radii, points } = series("a");
        const runs = engine.get("view-stats").layoutRuns;
        expect(
            model.run("viewport.zoom", { axisId: "x", domain: [2, 6] }).ok,
        ).toBe(true);
        expect(series("a").points).not.toBe(points);
        expect(series("a").buffers).toBe(buffers);
        expect(series("a").radii).toBe(radii);
        expect(engine.get("view-stats").layoutRuns).toBe(runs);
    });

    it("computes only the appended points' radii while the scale holds", () => {
        const data = createChartData();
        const model = createChartModel(
            BUBBLES([{ id: "a", kind: "scatter", xAxisId: "x", yAxisId: "y" }]),
            { extentOf: dataExtentOf(data), data },
        );
        data.set(
            "a",
            {
                x: column(1, 2),
                y: column(1, 2),
                fields: { size: column(4, 1) },
            },
            { sorted: false },
        );
        const engine = createChartEngine({
            model,
            data,
            host: createFakeHost().host,
        });
        engine.adapter.attach(fakeElement());
        const radius = () =>
            [
                ...(engine.get("view").series[0]?.radii ?? new Float32Array()),
            ].map((r) => Math.round(r * 100) / 100);
        expect(radius()).toEqual([24, 13]);
        data.append("a", { x: [3], y: [3], fields: { size: [4] } });
        expect(radius()).toEqual([24, 13, 24]);
        // a larger size moves the top: every radius again
        data.append("a", { x: [4], y: [4], fields: { size: [16] } });
        expect(radius()).toEqual([13, 7.5, 13, 24]);
    });
});

describe("a bubble's points, hover and focus", () => {
    it("draws its points with their radius and size, leaving out those of no size", () => {
        const { data, series } = chart(BUBBLES());
        const points = drawnPoints(series("a"), data, 100);
        expect(
            points.map(({ index, r, size, px, py }) => ({
                index,
                r,
                size,
                px,
                py,
            })),
        ).toEqual([
            { index: 0, r: 13, size: 100, ...pixel(1, 1) },
            { index: 1, r: 7.5, size: 25, ...pixel(5, 5) },
        ]);
    });

    it("hovers a big bubble from past the hover's radius, within its own", () => {
        const { model, engine } = chart(BUBBLES());
        model.run("series.set", { seriesId: "b", sizeRange: [10, 60] });
        // 40 px right of b's first bubble (radius 60)
        const centre = at(2, 8);
        engine.run("hover-at", { x: centre.x + 40, y: centre.y });
        const target = engine.get("hover")?.target;
        expect(target).toMatchObject({
            seriesId: "b",
            index: 0,
            r: 60,
            fields: { size: 400 },
        });
        // 20 px from a's first bubble (radius 13): within the hover's 24 px all the same
        const small = at(1, 1);
        engine.run("hover-at", { x: small.x + 20, y: small.y });
        expect(engine.get("hover")?.target).toMatchObject({
            seriesId: "a",
            index: 0,
            r: 13,
        });
        // 30 px from it: past both radii
        engine.run("hover-at", { x: small.x + 30, y: small.y });
        expect(engine.get("hover")?.target).toBeNull();
        // a point of no size is never hovered (a's third, at 9, 9)
        const none = at(9, 9);
        engine.run("hover-at", { x: none.x, y: none.y });
        expect(engine.get("hover")?.target).toBeNull();
    });

    it("puts its size in the tooltip's values, and opens the tooltip past its edge", () => {
        const { engine, series } = chart(BUBBLES());
        const centre = at(1, 1);
        engine.run("hover-at", centre);
        const hover = engine.get("hover");
        const target = hover?.target;
        if (!hover || !target) throw new Error("no target");
        expect(pointValues(target, series("a"))).toMatchObject({
            value: 1,
            // (no axis of its own: written by its value axis' format, as the data table)
            fields: [{ field: "size", axisId: "y", value: 100 }],
        });
        const anchor = tooltipAnchor("point", hover, target, series("a"));
        expect(anchor).toEqual({ ...centre, r: 13 });
        const placed = placeTooltip({
            anchor,
            size: { width: 50, height: 20 },
            bounds: { x: 0, y: 0, width: 1000, height: 400 },
        });
        // the gap (8) from the bubble's edge
        expect(placed.x).toBe(centre.x + 13 + 8);
    });

    it("is walked by the keyboard past the points of no size; the focus carries its radius and size", () => {
        const { model, engine, announcements } = chart(BUBBLES());
        model.run("focus.first", {});
        model.run("focus.in", {});
        expect(model.get("focus")).toMatchObject({ seriesId: "a", index: 0 });
        expect(engine.get("focused-point")).toMatchObject({ r: 13 });
        model.run("focus.next", {});
        expect(model.get("focus")).toMatchObject({ index: 1 });
        expect(announcements.at(-1)).toMatchObject({
            kind: "focus",
            index: 1,
            fields: { size: 25 },
        });
        // x 3 (size NaN) and x 9 (size 0) draw no point: the end
        expect(model.can("focus.next", {})).toBe(false);
    });

    it("is a data table column with its size column", () => {
        const { data, model } = chart(BUBBLES());
        const state = model.get("chart-state");
        const columns = chartDataTable.columns(
            undefined,
            state.series as readonly SeriesDescriptor[],
            state.axes,
            data,
        );
        expect(
            columns.map((entry) => [entry.seriesId, entry.field ?? null]),
        ).toEqual([
            ["a", null],
            ["a", "size"],
            ["b", null],
            ["b", "size"],
        ]);
    });
});

describe("bubbles from rows", () => {
    const table = createDataTable([
        { gdp: 1, life: 60, people: 9, name: "p" },
        { gdp: 4, life: 70, people: 36, name: "q" },
    ]);

    it("store the size field and pass sizeRange through", () => {
        const spec = {
            series: [
                {
                    kind: "scatter" as const,
                    x: "gdp",
                    y: "life",
                    size: "people",
                    sizeRange: [3, 30] as const,
                },
            ],
        };
        const document = inferChart(spec, table);
        expect(document.series[0]).toMatchObject({ sizeRange: [3, 30] });
        const data = createChartData();
        expect(fillChartData(data, spec, table).ok).toBe(true);
        expect([...(data.get("life")?.fields?.size ?? [])]).toEqual([9, 36]);
    });

    it("refuse a size field that is missing, not numbers, or on another kind", () => {
        const paths = (series: Parameters<typeof validateChartSpec>[0]) =>
            validateChartSpec(series, table).map((issue) => issue.path);
        expect(
            paths({
                series: [{ kind: "scatter", x: "gdp", y: "life", size: "no" }],
            }),
        ).toEqual(["/series/0/size"]);
        expect(
            paths({
                series: [
                    { kind: "scatter", x: "gdp", y: "life", size: "name" },
                ],
            }),
        ).toEqual(["/series/0/size"]);
        expect(
            paths({
                series: [{ kind: "line", x: "gdp", y: "life", size: "people" }],
            }),
        ).toEqual(["/series/0/size"]);
    });
});

/** A point's pixels as `drawnPoints` gives them (float32, as the view's points). */
function pixel(x: number, y: number) {
    const { x: px, y: py } = at(x, y);
    return { px: Math.fround(px), py: Math.fround(py) };
}
