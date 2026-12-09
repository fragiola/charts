// Lines, areas and scatters on a band (category) axis (Issue #18): a point is in the middle of
// its category's band, where the axis' tick is, for the view every painter draws from, the
// hover, the points at a place and a point's pixels.
import { describe, expect, it } from "vitest";
import { pointAxisLine } from "../../src/canvas/axis-line.ts";
import {
    pointTransform,
    scaleAxisTransform,
} from "../../src/coord/view-transform.ts";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { dataExtentOf } from "../../src/data/data-extent-of.ts";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import { pointPixels } from "../../src/engine/point-pixels.ts";
import type { ChartDocument } from "../../src/model/chart-types.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";
import { createBandScale } from "../../src/scale/create-band-scale.ts";
import { createLinearScale } from "../../src/scale/create-linear-scale.ts";
import { pointScale } from "../../src/scale/point-scale.ts";

const MONTHS = ["jan", "feb", "mar", "apr"];
const INSETS = { top: 10, bottom: 30, start: 50, end: 10 };

function chart(
    kinds: readonly ("line" | "area" | "scatter" | "bar")[],
    direction: "ltr" | "rtl" = "ltr",
) {
    const document: ChartDocument = {
        version: 1,
        axes: [
            { id: "month", dimension: "x", scale: "band", categories: MONTHS },
            { id: "amount", dimension: "y", scale: "linear", extent: [0, 10] },
        ],
        series: kinds.map((kind, index) => ({
            id: `s${index}`,
            kind,
            xAxisId: "month",
            yAxisId: "amount",
        })),
    };
    const data = createChartData();
    const model = createChartModel(document, { extentOf: dataExtentOf(data) });
    kinds.forEach((_, index) => {
        data.set(`s${index}`, {
            x: new Float64Array([0, 1, 2, 3]),
            y: new Float64Array([2 + index, 6, Number.NaN, 4]),
        });
    });
    const engine = createChartEngine({ model, data });
    engine.adapter.setLayout({ insets: INSETS, direction });
    engine.run("measure", { width: 1000, height: 400 });
    const view = () => engine.get("view");
    const ticks = () =>
        (view().axisBy.month?.ticks ?? []).map((tick) => tick.position);
    return { model, data, engine, view, ticks };
}

describe("pointScale", () => {
    const band = createBandScale({
        domain: MONTHS,
        range: [0, 400],
        paddingInner: 0.2,
        paddingOuter: 0.1,
    });

    it("maps a category's index to the middle of its band, and back", () => {
        const scale = pointScale(band);
        for (let index = 0; index < MONTHS.length; index++) {
            const middle = band.position(index) + band.bandwidth / 2;
            expect(scale.map(index)).toBeCloseTo(middle, 9);
            expect(scale.invert(middle)).toBeCloseTo(index, 9);
        }
        // a value between two categories lies between their middles
        expect(scale.map(0.5)).toBeCloseTo(
            (scale.map(0) + scale.map(1)) / 2,
            9,
        );
        expect(pointScale(band)).toBe(scale);
    });

    it("mirrors with a reversed range, and is the scale itself off a band axis", () => {
        const mirrored = createBandScale({
            domain: MONTHS,
            range: [400, 0],
            paddingInner: 0.2,
        });
        const scale = pointScale(mirrored);
        expect(scale.map(0)).toBeCloseTo(
            mirrored.position(0) + mirrored.bandwidth / 2,
            9,
        );
        expect(scale.map(0)).toBeGreaterThan(scale.map(3));
        expect(scale.invert(scale.map(2))).toBeCloseTo(2, 9);
        const linear = createLinearScale({ domain: [0, 1], range: [0, 10] });
        expect(pointScale(linear)).toBe(linear);
    });

    it("pointTransform and pointAxisLine place the same points; a bar's transform starts at the band's edge", () => {
        const linear = createLinearScale({ domain: [0, 10], range: [300, 0] });
        const transform = pointTransform(band, linear);
        expect(transform.x.straight).toBe(true);
        expect(transform.x.map(2)).toBeCloseTo(pointScale(band).map(2), 9);
        expect(transform.x.invert(transform.x.map(1.25))).toBeCloseTo(1.25, 9);
        expect(transform.y.map(5)).toBe(scaleAxisTransform(linear).map(5));
        expect(scaleAxisTransform(band).map(2)).toBeCloseTo(
            band.position(2),
            9,
        );
        const line = pointAxisLine({
            axisId: "x",
            dimension: "x",
            scale: band,
            domain: band.shown,
            zoomed: false,
            ticks: [],
        });
        expect(line?.d0).toBe(0);
        expect((line?.p0 ?? 0) + (line?.a ?? 0) * 3).toBeCloseTo(
            pointScale(band).map(3),
            9,
        );
    });
});

describe("a line, an area and a scatter on a band axis", () => {
    it("draws each point at its category's tick, gaps kept", () => {
        const { view, ticks } = chart(["line", "area", "scatter"]);
        const at = ticks();
        expect(at).toHaveLength(4);
        for (const series of view().series) {
            expect(series.length).toBe(4);
            for (let i = 0; i < 4; i++) {
                expect(series.points[i * 2]).toBeCloseTo(at[i] as number, 3);
            }
            expect(Number.isNaN(series.points[2 * 2 + 1] as number)).toBe(true);
            // the buffers hold the values; the transform is what places them
            expect(series.transform.x.map(1)).toBeCloseTo(at[1] as number, 6);
        }
        const [line, area] = view().series;
        expect(line?.path.startsWith("M")).toBe(true);
        expect(area?.path).toContain("Z");
        // the area's base is zero on the value axis
        const zero = view().axisBy.amount?.scale.map(0 as never);
        expect(area?.path).toContain(`${zero}`);
    });

    it("mirrors with the axis in a right-to-left chart", () => {
        const { view, ticks } = chart(["line"], "rtl");
        const at = ticks();
        const [line] = view().series;
        expect(at[0] as number).toBeGreaterThan(at[3] as number);
        for (let i = 0; i < 4; i++) {
            expect(line?.points[i * 2]).toBeCloseTo(at[i] as number, 3);
        }
    });

    it("follows a zoom of the bands", () => {
        const { model, view } = chart(["line"]);
        expect(
            model.run("viewport.zoom", { axisId: "month", domain: [1, 3] }).ok,
        ).toBe(true);
        const [line] = view().series;
        const scale = view().axisBy.month?.scale;
        if (scale?.kind !== "band") throw new Error("a band axis");
        // every point the line needs is still there, each at its band's middle
        const first = line?.start ?? 0;
        for (let i = 0; i < (line?.length ?? 0); i++) {
            expect(line?.points[i * 2]).toBeCloseTo(
                scale.position(first + i) + scale.bandwidth / 2,
                3,
            );
        }
        expect(line?.length).toBeGreaterThanOrEqual(2);
    });

    it("the hover finds the nearest point of a line, and a scatter's point under the pointer", () => {
        const { engine, view, ticks } = chart(["line"]);
        const at = ticks();
        const y = view().axisBy.amount?.scale.map(6 as never) as number;
        engine.run("hover-at", { x: (at[1] as number) + 4, y });
        const hover = engine.get("hover");
        expect(hover?.target).toMatchObject({ seriesId: "s0", index: 1 });
        expect(hover?.target?.px).toBeCloseTo(at[1] as number, 3);
        expect(hover?.target?.py).toBeCloseTo(y, 3);

        const scatter = chart(["scatter"]);
        const place = scatter.ticks()[3] as number;
        const py = scatter.view().axisBy.amount?.scale.map(4 as never);
        scatter.engine.run("hover-at", {
            x: place + 2,
            y: (py as number) - 2,
        });
        const hit = scatter.engine.get("hover");
        expect(hit?.target).toMatchObject({ seriesId: "s0", index: 3 });
        expect(hit?.target?.px).toBeCloseTo(place, 3);
    });

    it("a point's pixels are its band's middle, for a line as for a bar", () => {
        const { view, data, ticks } = chart(["line", "bar"]);
        const at = ticks();
        const stored = data.get("s0");
        if (!stored) throw new Error("stored");
        const pixels = pointPixels(
            view(),
            { id: "s0", xAxisId: "month", yAxisId: "amount" },
            stored,
            3,
        );
        expect(pixels?.px).toBeCloseTo(at[3] as number, 6);
    });

    it("the points at a place name the line's point of the hovered bar's category", () => {
        const { engine, view, ticks } = chart(["bar", "line"]);
        const bar = view().series[0]?.bars.find((entry) => entry.index === 1);
        if (!bar) throw new Error("a bar");
        engine.run("hover-at", {
            x: bar.x + bar.width / 2,
            y: bar.y + bar.height / 2,
        });
        expect(engine.get("hover")?.target).toMatchObject({
            seriesId: "s0",
            index: 1,
        });
        const points = engine.get("hover-points");
        expect(points.map((point) => [point.seriesId, point.index])).toEqual([
            ["s0", 1],
            ["s1", 1],
        ]);
        // the line's point is at the middle of the band, where the tick is
        expect(points[1]?.px).toBeCloseTo(ticks()[1] as number, 3);
        // and from the line's point, the bar of its category
        const y = view().axisBy.amount?.scale.map(4 as never) as number;
        engine.run("hover-at", { x: (ticks()[3] as number) + 1, y: y - 60 });
        expect(engine.get("hover")?.target).toMatchObject({
            seriesId: "s1",
            index: 3,
        });
        expect(
            engine
                .get("hover-points")
                .map((point) => [point.seriesId, point.index]),
        ).toEqual([
            ["s0", 3],
            ["s1", 3],
        ]);
    });
    it("the points at a place leave out a line with no value at that category", () => {
        const { engine, data, view } = chart(["bar", "line"]);
        // the bars have a value in March, the line has none there
        data.set("s0", {
            x: new Float64Array([0, 1, 2, 3]),
            y: new Float64Array([2, 6, 5, 4]),
        });
        const bar = view().series[0]?.bars.find((entry) => entry.index === 2);
        if (!bar) throw new Error("a bar");
        engine.run("hover-at", {
            x: bar.x + bar.width / 2,
            y: bar.y + bar.height / 2,
        });
        expect(engine.get("hover")?.target).toMatchObject({
            seriesId: "s0",
            index: 2,
        });
        // never February's or April's value under March
        expect(
            engine
                .get("hover-points")
                .map((point) => [point.seriesId, point.index]),
        ).toEqual([["s0", 2]]);
        // a line that ends before the category has no point there either
        data.set("s1", {
            x: new Float64Array([0, 1]),
            y: new Float64Array([3, 6]),
        });
        engine.run("hover-at", { x: bar.x + bar.width / 2 + 1, y: bar.y + 1 });
        expect(
            engine
                .get("hover-points")
                .map((point) => [point.seriesId, point.index]),
        ).toEqual([["s0", 2]]);
    });
    it("a key zooms the bands around the focused point's category, not around its index", () => {
        const { engine, model, data } = chart(["scatter"]);
        // the points are not in the categories' order: the first one is April's
        data.set(
            "s0",
            {
                x: new Float64Array([3, 2, 1, 0]),
                y: new Float64Array([2, 6, 5, 4]),
            },
            { sorted: false },
        );
        model.run("point.focus", { seriesId: "s0", index: 0 });
        engine.run("key", { key: "+" });
        const [from, to] = model.get("viewport").month ?? [0, 0];
        // towards April's band (3 to 4), which stays whole in view
        expect(to).toBeGreaterThan(3.5);
        expect(from).toBeGreaterThan(4 - to);
    });
    it("the keyboard brings the focused point's category into view on a zoomed band axis", () => {
        const { engine, model, data } = chart(["line"]);
        // two points per category: a point's index is not its category's
        data.set("s0", {
            x: new Float64Array([0, 0, 1, 1, 2, 2, 3, 3]),
            y: new Float64Array([1, 2, 3, 4, 5, 6, 7, 8]),
        });
        model.run("viewport.zoom", { axisId: "month", domain: [0, 1] });
        model.run("point.focus", { seriesId: "s0", index: 3 });
        engine.run("key", { key: "ArrowRight" });
        expect(model.get("focused-point")).toMatchObject({ index: 4 });
        // the fifth point is March's (band 2 to 3)
        const [from, to] = model.get("viewport").month ?? [0, 0];
        expect(from).toBeLessThanOrEqual(2.5);
        expect(to).toBeGreaterThanOrEqual(2.5);
    });
});
