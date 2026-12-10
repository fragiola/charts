// Two-field series in the view (Epic #62, Issue #57): an area or a bar series whose data has a
// `fields.base` column is drawn from its base to its value; the hover, the tooltip's values, the
// focus record and the brush carry or read both values; a stack wins over a base.
import { describe, expect, it } from "vitest";
import {
    createChartData,
    type SeriesInput,
} from "../../src/data/create-chart-data.ts";
import { dataExtentOf } from "../../src/data/data-extent-of.ts";
import { streamWork } from "../../src/data/stream-work.ts";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import { pointValues } from "../../src/geometry/tooltip-anchor.ts";
import { pointsInBrush } from "../../src/hit/points-in-brush.ts";
import type { ChartAnnouncement } from "../../src/keyboard/announcement.ts";
import type { ChartDocument } from "../../src/model/chart-types.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";
import { createFakeHost, fakeElement } from "../fixtures/fake-host.ts";

const column = (...values: number[]) => new Float64Array(values);
/** No insets: the plot is the fake element, 1000 × 400. */
const INSETS = { top: 0, bottom: 0, start: 0, end: 0 };

function chart(
    document: ChartDocument,
    values: Record<string, SeriesInput>,
    options: { maxLength?: number } = {},
) {
    const data = createChartData(options);
    const model = createChartModel(document, { extentOf: dataExtentOf(data) });
    for (const [id, series] of Object.entries(values)) {
        expect(
            data.set(id, series, {
                sorted: document.series.every(
                    (entry) => entry.orientation !== "horizontal",
                ),
            }).ok,
        ).toBe(true);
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

const AREA = (stack?: string): ChartDocument => ({
    version: 1,
    axes: [
        { id: "x", dimension: "x", scale: "linear" },
        { id: "y", dimension: "y", scale: "linear" },
    ],
    series: [
        {
            id: "a",
            kind: "area",
            xAxisId: "x",
            yAxisId: "y",
            ...(stack !== undefined ? { stack } : {}),
        },
    ],
});

// y 0..40 over 400 px: 10 px per unit, 0 at the bottom; x 0..4 over 1000 px
const RANGE = {
    x: column(0, 1, 2, 3, 4),
    y: column(20, 40, 30, 40, 20),
    fields: { base: column(0, 10, 5, 10, 0) },
};

describe("a range area", () => {
    it("closes its path along its base, which the view holds in pixels", () => {
        const { series, engine } = chart(AREA(), { a: RANGE });
        expect(engine.get("view").axisBy.y?.domain).toEqual([0, 40]);
        const view = series("a");
        expect(pairs(view.points)).toEqual([
            [0, 200],
            [250, 0],
            [500, 100],
            [750, 0],
            [1000, 200],
        ]);
        expect(view.baseLength).toBe(5);
        expect(pairs(view.base, view.baseLength)).toEqual([
            [0, 400],
            [250, 300],
            [500, 350],
            [750, 300],
            [1000, 400],
        ]);
        // the top edge forward, the base backward, closed
        expect(view.path).toBe(
            "M0,200L250,0L500,100L750,0L1000,200L1000,400L750,300L500,350L250,300L0,400Z",
        );
        expect(view.line).toBe("M0,200L250,0L500,100L750,0L1000,200");
        expect(view.baseLine).toBe("M0,400L250,300L500,350L750,300L1000,400");
        // the painters' buffers read the store's own base column
        const [run] = view.buffers.runs;
        expect(run?.kind === "polyline" && run.base).toBe(RANGE.fields.base);
    });

    it("has a gap in its fill where its base has no value; the top edge keeps its values", () => {
        const { series } = chart(AREA(), {
            a: {
                ...RANGE,
                fields: { base: column(0, 10, Number.NaN, 10, 0) },
            },
        });
        const view = series("a");
        expect(view.path.match(/Z/g)?.length).toBe(2);
        // as every painter draws it: the top edge is the series' own values
        expect(view.line).toBe("M0,200L250,0L500,100L750,0L1000,200");
        expect(view.baseLine).toBe("M0,400L250,300M750,300L1000,400");
    });

    it("in a stack, the stack wins: its base is ignored", () => {
        const { series, engine } = chart(AREA("s"), { a: RANGE });
        expect(engine.get("view").axisBy.y?.domain).toEqual([0, 40]);
        const view = series("a");
        expect(view.stack).toBeDefined();
        expect(
            pairs(view.base, view.baseLength).every(([, y]) => y === 400),
        ).toBe(true);
    });

    it("a line ignores a base: its own kind's view", () => {
        const { series } = chart(
            {
                ...AREA(),
                series: [{ ...AREA().series[0], kind: "line" } as never],
            },
            { a: RANGE },
        );
        expect(series("a").baseLength).toBe(0);
        expect(series("a").baseLine).toBe("");
    });

    it("keeps the append fast path: an append out of view makes no geometry again", () => {
        const { model, data, engine } = chart(AREA(), { a: RANGE });
        model.run("viewport.zoom", { axisId: "x", domain: [0, 1] });
        const before = engine.get("view").series;
        expect(before[0]?.path).not.toBe("");
        data.append("a", {
            x: column(5),
            y: column(30),
            fields: { base: column(3) },
        });
        expect(engine.get("view").series).toBe(before);
        expect(engine.get("view-stats").recomputedSeries).toBe(0);
    });

    it("a long stream's lower edge keeps its block index: an append costs what it appended", () => {
        const n = 200_000;
        const workOf = (length: number) => {
            const data = createChartData({ maxLength: length });
            const model = createChartModel(AREA(), {
                extentOf: dataExtentOf(data),
            });
            const walk = (count: number, from: number) => ({
                x: new Float64Array(count).map((_, i) => from + i),
                y: new Float64Array(count).map((_, i) => 20 + ((from + i) % 7)),
                fields: {
                    base: new Float64Array(count).map((_, i) => (from + i) % 5),
                },
            });
            data.set("a", walk(length, 0));
            const fake = createFakeHost();
            const engine = createChartEngine({ model, data, host: fake.host });
            engine.adapter.attach(fakeElement());
            const draw = () => {
                const [series] = engine.get("view").series;
                expect(series?.downsampled).toBe(true);
                expect(series?.baseLength).toBeGreaterThan(0);
                return series?.path.length ?? 0;
            };
            draw();
            data.append("a", walk(128, length));
            draw();
            data.append("a", walk(128, length + 128));
            draw();
            streamWork.read = 0;
            streamWork.written = 0;
            data.append("a", walk(128, length + 256));
            expect(draw()).toBeGreaterThan(0);
            return streamWork.read + streamWork.written;
        };
        const small = workOf(n);
        expect(workOf(n * 4)).toBe(small);
        expect(small).toBeLessThanOrEqual(128 * 30);
    });
});

const BARS = (
    orientation: "vertical" | "horizontal",
    time = false,
): ChartDocument => {
    const band = {
        id: orientation === "vertical" ? "x" : "y",
        dimension: orientation === "vertical" ? "x" : "y",
        scale: "band",
        categories: ["a", "b", "c"],
    } as const;
    const value = {
        id: orientation === "vertical" ? "y" : "x",
        dimension: orientation === "vertical" ? "y" : "x",
        scale: time ? "time" : "linear",
    } as const;
    return {
        version: 1,
        axes: orientation === "vertical" ? [band, value] : [value, band],
        series: [
            {
                id: "r",
                kind: "bar",
                xAxisId: "x",
                yAxisId: "y",
                orientation,
            },
        ],
    };
};

describe("floating bars", () => {
    it("a vertical bar spans its base to its value, and the hover gives both", () => {
        const { series, engine } = chart(BARS("vertical"), {
            r: {
                x: column(0, 1, 2),
                y: column(30, 10, 40),
                fields: { base: column(10, 20, 0) },
            },
        });
        expect(engine.get("view").axisBy.y?.domain).toEqual([0, 40]);
        const bars = series("r").bars;
        expect(
            bars.map((bar) => [bar.value, bar.base, bar.y, bar.height]),
        ).toEqual([
            [30, 10, 100, 200],
            [10, 20, 200, 100],
            [40, 0, 0, 400],
        ]);
        const first = bars[0];
        if (!first) throw new Error("no bar");
        engine.run("hover-at", { x: first.x + 1, y: 200 });
        const target = engine.get("hover")?.target;
        expect(target).toMatchObject({
            seriesId: "r",
            index: 0,
            y: 30,
            fields: { base: 10 },
        });
        if (!target) throw new Error("no target");
        expect(pointValues(target, series("r"))).toMatchObject({
            value: 30,
            fields: [{ field: "base", axisId: "y", value: 10 }],
        });
    });

    it("a horizontal bar on a time axis (an x-range) spans along x", () => {
        const day = 86_400_000;
        const { series, engine } = chart(BARS("horizontal", true), {
            r: {
                x: column(3 * day, 5 * day, 9 * day),
                y: column(0, 1, 2),
                fields: { base: column(1 * day, 2 * day, 6 * day) },
            },
        });
        expect(engine.get("view").axisBy.x?.domain).toEqual([day, 9 * day]);
        // 1000 px for 8 days: 125 px a day
        const bars = series("r").bars;
        expect(bars.map((bar) => [bar.x, bar.width])).toEqual([
            [0, 250],
            [125, 375],
            [625, 375],
        ]);
    });

    it("holds in a brush when its span meets the brush's range", () => {
        const { model, data } = chart(BARS("vertical"), {
            r: {
                x: column(0, 1, 2),
                y: column(30, 10, 40),
                fields: { base: column(10, 20, 35) },
            },
        });
        const refs = pointsInBrush(model.get("chart-state"), data, {
            ranges: [{ axisId: "y", range: [12, 18] }],
        });
        // [10, 30] and [10, 20] meet 12..18; [35, 40] does not
        expect(refs.map((ref) => ref.index)).toEqual([0, 1]);
    });

    it("the focus and the selection records carry the base", () => {
        const { model, announcements } = chart(BARS("vertical"), {
            r: {
                x: column(0, 1, 2),
                y: column(30, 10, 40),
                fields: { base: column(10, 20, 0) },
            },
        });
        model.run("point.focus", { seriesId: "r", index: 1 });
        expect(announcements.at(-1)).toMatchObject({
            kind: "focus",
            index: 1,
            y: 10,
            fields: { base: 20 },
        });
        model.run("selection.set", { points: [{ seriesId: "r", index: 2 }] });
        expect(announcements.at(-1)).toMatchObject({
            kind: "selection",
            added: { index: 2, fields: { base: 0 } },
        });
    });

    it("in a stack, the stack wins: the base is ignored, and the tooltip leaves it out", () => {
        const document = BARS("vertical");
        const { series, engine } = chart(
            {
                ...document,
                series: document.series.map((entry) => ({
                    ...entry,
                    stack: "s",
                })),
            },
            {
                r: {
                    x: column(0, 1, 2),
                    y: column(30, 10, 40),
                    fields: { base: column(10, 20, 0) },
                },
            },
        );
        const bars = series("r").bars;
        expect(bars.every((bar) => bar.base === undefined)).toBe(true);
        expect(bars.map((bar) => bar.height)).toEqual([300, 100, 400]);
        engine.run("hover-at", { x: (bars[0]?.x ?? 0) + 1, y: 300 });
        const target = engine.get("hover")?.target;
        if (!target) throw new Error("no target");
        expect(pointValues(target, series("r")).fields).toEqual([]);
    });
});
