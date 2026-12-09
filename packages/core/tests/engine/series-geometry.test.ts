// The view's geometry for stacks, curves and bars: what every painter draws from.
import { describe, expect, it } from "vitest";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { dataExtentOf } from "../../src/data/data-extent-of.ts";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import type { ChartDocument } from "../../src/model/chart-types.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";
import { createFakeHost, fakeElement, input } from "../fixtures/fake-host.ts";

const column = (...values: number[]) => new Float64Array(values);
/** No insets: the plot is the fake element, 1000 × 400. */
const INSETS = { top: 0, bottom: 0, start: 0, end: 0 };

function chart(
    document: ChartDocument,
    values: Record<string, { x: Float64Array; y: Float64Array }>,
    direction: "ltr" | "rtl" = "ltr",
) {
    const data = createChartData();
    const model = createChartModel(document, { extentOf: dataExtentOf(data) });
    for (const [id, series] of Object.entries(values)) {
        expect(data.set(id, series, { sorted: false }).ok).toBe(true);
    }
    const fake = createFakeHost();
    const engine = createChartEngine({ model, data, host: fake.host });
    engine.adapter.setLayout({ insets: INSETS, direction });
    const element = fakeElement();
    engine.adapter.attach(element);
    const series = (id: string) => {
        const view = engine
            .get("view")
            .series.find((entry) => entry.seriesId === id);
        if (!view) throw new Error(`no series ${id}`);
        return view;
    };
    return { data, model, engine, fake, element, series };
}

const x = column(0, 1, 2, 3, 4);

const AREAS = (
    y: Partial<ChartDocument["axes"][number]> = {},
    series: Partial<ChartDocument["series"][number]> = {},
): ChartDocument => ({
    version: 1,
    axes: [
        { id: "x", dimension: "x", scale: "linear" },
        { id: "y", dimension: "y", scale: "linear", ...y },
    ],
    series: [
        {
            id: "a",
            kind: "area",
            xAxisId: "x",
            yAxisId: "y",
            stack: "s",
            ...series,
        },
        {
            id: "b",
            kind: "area",
            xAxisId: "x",
            yAxisId: "y",
            stack: "s",
            ...series,
        },
    ],
});

describe("stacked areas in the view", () => {
    const values = {
        a: { x, y: column(10, 20, 30, 20, 10) },
        b: { x, y: column(30, 20, 10, 20, 30) },
    };

    it("the value axis counts the sums; each area runs from the layer below to its own end", () => {
        const { engine, series } = chart(AREAS(), values);
        expect(engine.get("view").axisBy.y?.domain).toEqual([0, 40]);
        // 400 px for 40 units: a at 10 px per unit from the bottom
        expect([...series("a").points].filter((_, i) => i % 2 === 1)).toEqual([
            300, 200, 100, 200, 300,
        ]);
        expect(series("a").baseLength).toBe(5);
        expect([...series("a").base].filter((_, i) => i % 2 === 1)).toEqual([
            400, 400, 400, 400, 400,
        ]);
        // b ends at the sum, and starts where a ends
        expect([...series("b").points].filter((_, i) => i % 2 === 1)).toEqual([
            0, 0, 0, 0, 0,
        ]);
        expect([...series("b").base]).toEqual([...series("a").points]);
        expect(series("b").path).toBe(
            "M0,0L250,0L500,0L750,0L1000,0L1000,300L750,200L500,100L250,200L0,300Z",
        );
        expect(series("b").line).toBe("M0,0L250,0L500,0L750,0L1000,0");
        expect(series("b").stack?.y0[2]).toBe(30);
        expect(series("b").stack?.y1[2]).toBe(40);
    });

    it("the buffers are the layer's columns, in data space, with the area's base", () => {
        const { data, series } = chart(AREAS(), values);
        const run = series("b").buffers.runs[0];
        if (run?.kind !== "polyline") throw new Error("not a polyline");
        expect(run.xs).toBe(data.get("b")?.x);
        expect(run.ys).toBe(series("b").stack?.y1);
        expect(run.base).toBe(series("b").stack?.y0);
        expect(series("b").transform.y.map(40)).toBeCloseTo(0);
    });

    it("100 %: the layers fill the axis", () => {
        const { engine, series } = chart(
            AREAS({ stackOffset: "expand" }),
            values,
        );
        expect(engine.get("view").axisBy.y?.domain).toEqual([0, 1]);
        expect([...series("b").points].filter((_, i) => i % 2 === 1)).toEqual([
            0, 0, 0, 0, 0,
        ]);
        expect(series("a").points[1]).toBeCloseTo(300);
        expect(series("a").points[5]).toBeCloseTo(100);
    });

    it("reverse order puts the last series at the bottom", () => {
        const { series } = chart(AREAS({ stackOrder: "reverse" }), values);
        expect(series("b").baseLength).toBe(5);
        expect(series("b").base[1]).toBe(400);
        expect(series("a").points[1]).toBe(0);
    });

    it("a gap is a gap of its own area; the area above sits on what is left", () => {
        const { series } = chart(AREAS(), {
            a: { x, y: column(10, 20, Number.NaN, 20, 10) },
            b: { x, y: column(30, 20, 10, 20, 30) },
        });
        expect(series("a").path.match(/Z/g)).toHaveLength(2);
        expect(series("a").points[5]).toBeNaN();
        // b at the gap: from zero to its own value
        expect(series("b").base[5]).toBe(400);
        expect(series("b").points[5]).toBe(300);
        expect(series("b").path.match(/Z/g)).toHaveLength(1);
    });

    it("hiding a series restacks the others, and the axis keeps its room", () => {
        const { engine, model, series } = chart(AREAS(), values);
        model.run("series.hide", { seriesId: "a" });
        expect(engine.get("view").axisBy.y?.domain).toEqual([0, 40]);
        expect(series("b").base[1]).toBe(400);
        expect(series("b").points[1]).toBe(100);
    });

    it("a downsampled stacked area keeps its lower edge, sampled on its own", () => {
        const n = 20_000;
        const long = new Float64Array(n).map((_, i) => i);
        const { series } = chart(AREAS(), {
            a: {
                x: long,
                y: new Float64Array(n).map((_, i) => 5 + Math.sin(i)),
            },
            b: {
                x: long,
                y: new Float64Array(n).map((_, i) => 5 + Math.cos(i)),
            },
        });
        const b = series("b");
        expect(b.downsampled).toBe(true);
        expect(b.length).toBeLessThanOrEqual(4016);
        expect(b.baseLength).toBeGreaterThan(1000);
        expect(b.baseLength).toBeLessThanOrEqual(4016);
        expect(b.path.match(/Z/g)).toHaveLength(1);
        expect(b.path).not.toContain("NaN");
        // the lower edge is a's line, sample for sample
        expect([...b.base.subarray(0, b.baseLength * 2)]).toEqual([
            ...series("a").points.subarray(0, series("a").length * 2),
        ]);
    });

    it("the hover and the focus are at the layer's end, with the point's own value", () => {
        const { engine, model, element, fake } = chart(AREAS(), values);
        element.dispatchEvent(
            input("pointermove", { clientX: 500, clientY: 5 }),
        );
        fake.frame();
        expect(engine.get("hover")?.target).toMatchObject({
            seriesId: "b",
            index: 2,
            y: 10,
            px: 500,
            py: 0,
        });
        model.run("point.focus", { seriesId: "b", index: 1 });
        expect(engine.get("focused-point")).toMatchObject({
            y: 20,
            px: 250,
            py: 0,
            inPlot: true,
        });
    });
});

describe("curves and gaps in the view", () => {
    const one = (series: Partial<ChartDocument["series"][number]>) =>
        chart(
            {
                version: 1,
                axes: [
                    { id: "x", dimension: "x", scale: "linear" },
                    {
                        id: "y",
                        dimension: "y",
                        scale: "linear",
                        extent: [0, 40],
                    },
                ],
                series: [
                    {
                        id: "a",
                        kind: "area",
                        xAxisId: "x",
                        yAxisId: "y",
                        ...series,
                    },
                ],
            },
            { a: { x, y: column(10, 20, Number.NaN, 20, 10) } },
        ).series("a");

    it("a line follows its curve, the area under it too", () => {
        const view = one({ curve: "step-after" });
        expect(view.curve).toBe("step-after");
        expect(view.line).toBe(
            "M0,300L250,300L250,200M750,200L1000,200L1000,300",
        );
        expect(view.path).toBe(
            "M0,400L0,300L250,300L250,200L250,400ZM750,400L750,200L1000,200L1000,300L1000,400Z",
        );
        expect(one({ curve: "monotone" }).line).toBe(
            "M0,300L250,200M750,200L1000,300",
        );
        expect(one({}).curve).toBe("linear");
    });

    it("connectGaps runs over the missing point; the points keep it", () => {
        const view = one({ connectGaps: true });
        expect(view.connectGaps).toBe(true);
        expect(view.line).toBe("M0,300L250,200L750,200L1000,300");
        expect(view.path.match(/Z/g)).toHaveLength(1);
        expect(view.points[5]).toBeNaN();
        const run = view.buffers.runs[0];
        expect(run?.kind === "polyline" && run.connectGaps).toBe(true);
    });

    it("a monotone curve through three points or more is drawn with curves, in the buffers too", () => {
        const { series } = chart(
            {
                version: 1,
                axes: [
                    { id: "x", dimension: "x", scale: "linear" },
                    { id: "y", dimension: "y", scale: "linear" },
                ],
                series: [
                    {
                        id: "a",
                        kind: "line",
                        xAxisId: "x",
                        yAxisId: "y",
                        curve: "monotone",
                    },
                ],
            },
            { a: { x, y: column(0, 30, 10, 40, 20) } },
        );
        expect(series("a").line.match(/C/g)).toHaveLength(4);
        const run = series("a").buffers.runs[0];
        expect(run?.kind === "polyline" && run.curve).toBe("monotone");
    });

    it("a downsampled line is drawn straight, whatever its curve", () => {
        const n = 20_000;
        const { series } = chart(
            {
                version: 1,
                axes: [
                    { id: "x", dimension: "x", scale: "linear" },
                    { id: "y", dimension: "y", scale: "linear" },
                ],
                series: [
                    {
                        id: "a",
                        kind: "line",
                        xAxisId: "x",
                        yAxisId: "y",
                        curve: "monotone",
                    },
                ],
            },
            {
                a: {
                    x: new Float64Array(n).map((_, i) => i),
                    y: new Float64Array(n).map((_, i) => Math.sin(i)),
                },
            },
        );
        expect(series("a").downsampled).toBe(true);
        expect(series("a").line).not.toContain("C");
    });
});

const BARS = (
    band: Partial<ChartDocument["axes"][number]> = {},
    value: Partial<ChartDocument["axes"][number]> = {},
    horizontal = false,
): ChartDocument => ({
    version: 1,
    axes: [
        {
            id: "c",
            dimension: horizontal ? "y" : "x",
            scale: "band",
            categories: ["p", "q", "r", "s"],
            bandPadding: 0,
            bandPaddingOuter: 0,
            ...band,
        },
        {
            id: "v",
            dimension: horizontal ? "x" : "y",
            scale: "linear",
            ...value,
        },
    ],
    series: ["m", "n"].map((id) => ({
        id,
        kind: "bar" as const,
        xAxisId: horizontal ? "v" : "c",
        yAxisId: horizontal ? "c" : "v",
    })),
});
const index = column(0, 1, 2, 3);
describe("bars in the view", () => {
    const values = {
        m: { x: index, y: column(10, 20, -10, 0) },
        n: { x: index, y: column(30, 20, -30, 40) },
    };

    it("grouped bars: side by side in the band, from zero", () => {
        const { engine, series } = chart(BARS(), values);
        expect(engine.get("view").axisBy.v?.domain).toEqual([-30, 40]);
        // 1000 px for 4 bands; 400 px for 70 units
        const m = series("m").bars;
        expect(m.map((bar) => bar.index)).toEqual([0, 1, 2, 3]);
        expect(m[0]?.x).toBeCloseTo(0);
        expect(m[0]?.width).toBeCloseTo(125);
        expect(series("n").bars[0]?.x).toBeCloseTo(125);
        const zero = (40 / 70) * 400;
        expect((m[0]?.y ?? 0) + (m[0]?.height ?? 0)).toBeCloseTo(zero);
        expect(m[2]?.y).toBeCloseTo(zero);
        expect(m[2]?.height).toBeCloseTo((10 / 70) * 400);
        expect(m[3]?.height).toBe(0);
        expect(series("m").orientation).toBe("vertical");
    });

    it("the band's padding, alignment and the gap between bars come from the axis", () => {
        const { series } = chart(
            BARS({
                bandPadding: 0.5,
                bandPaddingOuter: 0.25,
                bandAlign: 0,
                barGap: 0.5,
            }),
            values,
        );
        // 4 - 0.5 + 0.5 = 4 steps of 250, bands of 125, aligned at the start
        const m = series("m").bars[0];
        const n = series("n").bars[0];
        // slots of 62.5, bars of half a slot in their middle
        expect(m?.width).toBeCloseTo(31.25);
        expect(m?.x).toBeCloseTo(15.625);
        expect(n?.x).toBeCloseTo(62.5 + 15.625);
        expect(series("m").bars[1]?.x).toBeCloseTo(250 + 15.625);
    });

    it("stacked bars: the band's barMode, positives up and negatives down", () => {
        const { engine, series } = chart(BARS({ barMode: "stacked" }), values);
        expect(engine.get("view").axisBy.v?.domain).toEqual([-40, 40]);
        const n = series("n").bars;
        expect(n[0]?.width).toBeCloseTo(250);
        // n on m: 10 → 40
        expect(n[0]?.y).toBeCloseTo(0);
        expect(n[0]?.height).toBeCloseTo(150);
        // -10 → -40
        expect(n[2]?.y).toBeCloseTo(250);
        expect(n[2]?.height).toBeCloseTo(150);
        expect(n[2]?.anchorY).toBeCloseTo(400);
    });

    it("100 % bars: each band's pile fills the axis", () => {
        const { engine, series } = chart(
            BARS({ barMode: "stacked" }, { stackOffset: "expand" }),
            {
                m: { x: index, y: column(10, 20, 0, 5) },
                n: { x: index, y: column(30, 20, 0, 15) },
            },
        );
        expect(engine.get("view").axisBy.v?.domain).toEqual([0, 1]);
        expect(series("m").bars.map((bar) => bar.height)).toEqual([
            100, 200, 0, 100,
        ]);
        expect(series("n").bars.map((bar) => [bar.y, bar.height])).toEqual([
            [0, 300],
            [0, 200],
            [400, 0],
            [0, 300],
        ]);
    });

    it("horizontal bars: the axes swapped, the values in x", () => {
        const { engine, series } = chart(BARS({}, {}, true), {
            m: { x: column(10, 20, -10, 0), y: index },
            n: { x: column(30, 20, -30, 40), y: index },
        });
        expect(series("m").orientation).toBe("horizontal");
        expect(engine.get("view").axisBy.v?.domain).toEqual([-30, 40]);
        const zero = (30 / 70) * 1000;
        const m = series("m").bars;
        // the first category is on top: a band y axis reads top-down, and so does its group
        expect(m[0]?.height).toBeCloseTo(50);
        expect(m[0]?.y).toBeCloseTo(0);
        expect(series("n").bars[0]?.y).toBeCloseTo(50);
        expect(m[0]?.x).toBeCloseTo(zero);
        expect(m[0]?.width).toBeCloseTo((10 / 70) * 1000);
        expect((m[2]?.x ?? 0) + (m[2]?.width ?? 0)).toBeCloseTo(zero);
        expect(m[0]?.anchorX).toBeCloseTo(zero + (10 / 70) * 1000);
        expect(m[0]?.anchorY).toBeCloseTo(25);
    });

    it("mirrors in a right-to-left page", () => {
        const ltr = chart(BARS(), values).series("m").bars;
        const rtl = chart(BARS(), values, "rtl").series("m").bars;
        rtl.forEach((bar, i) => {
            const mirror = ltr[i];
            expect(bar.x).toBeCloseTo(
                1000 - (mirror?.x ?? 0) - (mirror?.width ?? 0),
            );
            expect(bar.y).toBeCloseTo(mirror?.y ?? 0);
        });
    });

    it("the buffers are rectangles in band places and values; the transform draws them", () => {
        const { series } = chart(BARS({ barMode: "stacked" }), values);
        const n = series("n");
        const run = n.buffers.runs[0];
        if (run?.kind !== "rect") throw new Error("not rects");
        expect(run.length).toBe(4);
        expect([...(run.x as Float64Array)]).toEqual([0, 1, 2, 3]);
        expect([...(run.y as Float64Array)]).toEqual([10, 20, -40, 0]);
        expect([...(run.height as Float64Array)]).toEqual([30, 20, 30, 40]);
        expect(n.transform.x.map(1)).toBeCloseTo(250);
        expect(n.transform.y.map(40)).toBeCloseTo(0);
    });

    it("on a log axis a bar starts at the axis' lowest value, and one it cannot place is left out", () => {
        const { series } = chart(BARS({}, { scale: "log" }), {
            m: { x: index, y: column(1, 10, 100, -5) },
            n: { x: index, y: column(100, 0, 1, 1) },
        });
        const m = series("m").bars;
        expect(m.map((bar) => bar.index)).toEqual([0, 1, 2]);
        expect(m[2]?.y).toBeCloseTo(0);
        expect(m[2]?.height).toBeCloseTo(400);
        expect(m[0]?.height).toBeCloseTo(0);
        for (const bar of [...m, ...series("n").bars]) {
            expect(Number.isFinite(bar.y + bar.height)).toBe(true);
        }
    });

    it("the hover is the bar under the pointer, anchored at its end", () => {
        const { engine, element, fake } = chart(
            BARS({ barMode: "stacked" }),
            values,
        );
        element.dispatchEvent(
            input("pointermove", { clientX: 600, clientY: 300 }),
        );
        fake.frame();
        expect(engine.get("hover")?.target).toMatchObject({
            seriesId: "n",
            index: 2,
            y: -30,
            px: 625,
            py: 400,
        });
    });
});

describe("a band axis zooms and pans", () => {
    const values = {
        m: { x: index, y: column(10, 20, 30, 40) },
        n: { x: index, y: column(1, 2, 3, 4) },
    };

    it("shows the span of bands of its viewport; its ticks are the bands in view", () => {
        const { engine, model, series } = chart(
            BARS({ barMode: "stacked" }),
            values,
        );
        const before = series("m");
        expect(
            model.run("viewport.zoom", { axisId: "c", domain: [1, 3] }).ok,
        ).toBe(true);
        const axis = engine.get("view").axisBy.c;
        expect(axis?.zoomed).toBe(true);
        expect(axis?.domain).toEqual([1, 3]);
        expect(axis?.ticks).toEqual([
            { value: 1, position: 250 },
            { value: 2, position: 750 },
        ]);
        const after = series("m");
        // the value axis counts the sums (44): m's 20 is 20 ÷ 44 of 400 px
        const height = (20 / 44) * 400;
        expect(after.bars[1]?.x).toBe(0);
        expect(after.bars[1]?.width).toBe(500);
        expect(after.bars[1]?.y).toBeCloseTo(400 - height);
        expect(after.bars[1]?.height).toBeCloseTo(height);
        expect(after.bars[0]?.x).toBe(-500);
        // the same buffers under another transform
        expect(after.buffers).toBe(before.buffers);
        expect(after.transform).not.toBe(before.transform);
    });

    it("pans by band places, stops at its ends, and resets", () => {
        const { engine, model } = chart(BARS(), values);
        model.run("viewport.zoom", { axisId: "c", domain: [0, 2] });
        const panned = model.run("viewport.pan", { axisId: "c", by: 0.5 });
        expect(panned.ok && panned.value.domain).toEqual([0.5, 2.5]);
        const stopped = model.run("viewport.pan", { axisId: "c", by: 9 });
        expect(stopped.ok && stopped.value.domain).toEqual([2, 4]);
        // zooming out to every band is "not zoomed"
        const out = model.run("viewport.zoom", {
            axisId: "c",
            factor: 4,
            around: 3,
        });
        expect(out.ok && out.value.domain).toBeNull();
        expect(engine.get("view").axisBy.c?.zoomed).toBe(false);
        expect(engine.get("view").axisBy.c?.domain).toEqual([0, 4]);
    });

    it("never shows less than one band", () => {
        const { model } = chart(BARS(), values);
        const refused = model.run("viewport.zoom", {
            axisId: "c",
            domain: [1, 1.5],
        });
        expect(!refused.ok && refused.error.code).toBe("refused");
        expect(
            model.run("viewport.zoom", { axisId: "c", domain: [1, 2] }).ok,
        ).toBe(true);
    });

    it("the wheel zooms around the band under the pointer, a drag pans, on the band axis by default", () => {
        const { engine, model, element, fake } = chart(BARS(), values);
        for (let i = 0; i < 6; i++) {
            element.dispatchEvent(
                input("wheel", { deltaY: -100, clientX: 750, clientY: 200 }),
            );
            fake.frame();
        }
        const zoomed = model.get("viewport").c;
        if (!zoomed) throw new Error("not zoomed");
        expect(zoomed[1] - zoomed[0]).toBeLessThan(4);
        // the place under the pointer (3 of 4) stays under it
        const scale = engine.get("view").axisBy.c?.scale;
        expect(scale?.kind === "band" && scale.invert(750)).toBeCloseTo(3);
        fake.advance(1000);
        element.dispatchEvent(
            input("pointerdown", { clientX: 600, clientY: 200 }),
        );
        element.dispatchEvent(
            input("pointermove", { clientX: 700, clientY: 200, buttons: 1 }),
        );
        fake.frame();
        element.dispatchEvent(
            input("pointerup", { clientX: 700, clientY: 200 }),
        );
        fake.frame();
        const panned = model.get("viewport").c;
        if (!panned) throw new Error("not zoomed");
        expect(panned[0]).toBeLessThan(zoomed[0]);
        expect(panned[1] - panned[0]).toBeCloseTo(zoomed[1] - zoomed[0]);
    });

    it("a horizontal chart zooms its band axis along y when it is the zoom axis", () => {
        const data = createChartData();
        const model = createChartModel(BARS({}, {}, true), {
            extentOf: dataExtentOf(data),
        });
        data.set("m", { x: column(1, 2, 3, 4), y: index }, { sorted: false });
        const fake = createFakeHost();
        const engine = createChartEngine({
            model,
            data,
            host: fake.host,
            zoomAxisId: "c",
        });
        engine.adapter.setLayout({ insets: INSETS });
        const element = fakeElement();
        engine.adapter.attach(element);
        for (let i = 0; i < 6; i++) {
            // 100 px from the top of 400: place 1 of 4 (the band axis runs down)
            element.dispatchEvent(
                input("wheel", { deltaY: -100, clientX: 10, clientY: 100 }),
            );
            fake.frame();
        }
        const scale = engine.get("view").axisBy.c?.scale;
        expect(model.get("viewport").c).toBeDefined();
        expect(scale?.kind === "band" && scale.invert(100)).toBeCloseTo(1);
        // found in review: a drag straight down was a click, as only x made a press a drag
        fake.advance(1000);
        const zoomed = model.get("viewport").c;
        if (!zoomed) throw new Error("not zoomed");
        element.dispatchEvent(
            input("pointerdown", { clientX: 500, clientY: 100 }),
        );
        element.dispatchEvent(
            input("pointermove", { clientX: 500, clientY: 150, buttons: 1 }),
        );
        fake.frame();
        element.dispatchEvent(
            input("pointerup", { clientX: 500, clientY: 150 }),
        );
        fake.frame();
        const panned = model.get("viewport").c;
        if (!panned) throw new Error("not zoomed");
        // the axis runs down: dragging down brings the bands above (the earlier ones) into view
        expect(panned[0]).toBeLessThan(zoomed[0]);
        expect(panned[1] - panned[0]).toBeCloseTo(zoomed[1] - zoomed[0]);
    });

    it("a pinch zooms a y zoom axis around the fingers' y", () => {
        // found in review: it zoomed around the y of the last wheel (the top, with none)
        const data = createChartData();
        const model = createChartModel(BARS({}, {}, true), {
            extentOf: dataExtentOf(data),
        });
        data.set("m", { x: column(1, 2, 3, 4), y: index }, { sorted: false });
        const fake = createFakeHost();
        const engine = createChartEngine({
            model,
            data,
            host: fake.host,
            zoomAxisId: "c",
        });
        engine.adapter.setLayout({ insets: INSETS });
        const element = fakeElement();
        engine.adapter.attach(element);
        const placeAt = (y: number) => {
            const scale = engine.get("view").axisBy.c?.scale;
            return scale?.kind === "band" ? scale.invert(y) : Number.NaN;
        };
        const under = placeAt(300);
        const touch = (type: string, pointerId: number, clientX: number) =>
            element.dispatchEvent(
                input(type, {
                    pointerType: "touch",
                    pointerId,
                    clientX,
                    clientY: 300,
                }),
            );
        touch("pointerdown", 1, 450);
        touch("pointerdown", 2, 550);
        touch("pointermove", 1, 350);
        touch("pointermove", 2, 650);
        fake.frame();
        touch("pointerup", 2, 650);
        touch("pointerup", 1, 350);
        fake.frame();
        expect(model.get("viewport").c).toBeDefined();
        expect(placeAt(300)).toBeCloseTo(under);
    });
});
