// A stream through the engine: the viewport follows the data's end while pinned to it, stays
// where it is when scrolled back, never moves during a gesture; an append the store refuses
// changes nothing; the focused, selected and hovered points stay on their data when the head is
// dropped; appended data is announced as a record, at most once per interval; and an append
// costs in proportion to what was appended (counted, not timed).
import { beforeEach, describe, expect, it } from "vitest";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { createDataTable } from "../../src/data/create-data-table.ts";
import { dataExtentOf } from "../../src/data/data-extent-of.ts";
import { streamWork } from "../../src/data/stream-work.ts";
import type { ChartSpec } from "../../src/defaults/chart-spec.ts";
import { fillChartData } from "../../src/defaults/fill-chart-data.ts";
import { inferChart } from "../../src/defaults/infer-chart.ts";
import {
    type ChartEngineOptions,
    createChartEngine,
} from "../../src/engine/chart-engine.ts";
import { pointShiftsOf } from "../../src/engine/point-shifts.ts";
import { DATA_META } from "../../src/keyboard/announcement.ts";
import type { ChartDocument } from "../../src/model/chart-types.ts";
import {
    type CommandEvent,
    createChartModel,
} from "../../src/model/create-chart-model.ts";
import type { LinearScale } from "../../src/scale/create-linear-scale.ts";
import { DOCUMENT } from "../fixtures/chart.ts";
import { createFakeHost, fakeElement, input } from "../fixtures/fake-host.ts";

const INSETS = { top: 10, bottom: 30, start: 50, end: 10 };
const SERIES = ["a", "b", "c"] as const;

/**
 * An attached engine over three series of 1 000 points a second apart (x 0 to 999 000), each
 * keeping at most `maxLength` points; element 1000 × 400, plot x 50..990.
 */
function setup(
    maxLength?: number,
    options: Partial<ChartEngineOptions> = {},
    document: ChartDocument = DOCUMENT,
) {
    const data = createChartData(maxLength !== undefined ? { maxLength } : {});
    const model = createChartModel(document, { extentOf: dataExtentOf(data) });
    const x = new Float64Array(1000).map((_, i) => i * 1000);
    for (const id of SERIES) {
        data.set(id, { x, y: new Float64Array(1000).map((_, i) => i % 50) });
    }
    const fake = createFakeHost();
    const engine = createChartEngine({
        model,
        data,
        host: fake.host,
        ...options,
    });
    engine.adapter.setLayout({ insets: INSETS });
    const element = fakeElement();
    engine.adapter.attach(element);
    const events: CommandEvent[] = [];
    model.subscribe((event) => events.push(event));
    let next = 1000;
    /** appends `count` points, a second apart, to every series */
    const append = (count: number) => {
        const more = new Float64Array(count).map((_, i) => (next + i) * 1000);
        const y = new Float64Array(count).map((_, i) => (next + i) % 50);
        next += count;
        return SERIES.map((id) => data.append(id, { x: more, y }));
    };
    return { model, data, engine, fake, element, events, append };
}

beforeEach(() => {
    streamWork.read = 0;
    streamWork.written = 0;
});

describe("an append at the pinned edge", () => {
    it("moves a zoomed domain that ends at the data's end with it, keeping its span", () => {
        const { model, engine, append, events } = setup();
        model.run("viewport.zoom", { axisId: "x", domain: [799_000, 999_000] });
        expect(model.is("axis-following", { axisId: "x" })).toBe(true);
        events.length = 0;
        append(10);
        expect(model.get("viewport").x).toEqual([809_000, 1_009_000]);
        expect(engine.get("view").axisBy.x?.domain).toEqual([
            809_000, 1_009_000,
        ]);
        expect(model.get("follow")).toEqual(["x"]);
        // the engine changed the model by a command, tagged as the data's
        expect(events.map((event) => event.command)).toEqual([
            "viewport.follow",
        ]);
        expect(events[0]?.meta).toBe(DATA_META);
        expect(events[0]?.transient).toBe(false);
        append(5);
        expect(model.get("viewport").x).toEqual([814_000, 1_014_000]);
    });

    it("grows an axis that is not zoomed with its data", () => {
        const { model, engine, append, events } = setup();
        append(10);
        expect(engine.get("view").axisBy.x?.domain).toEqual([0, 1_009_000]);
        expect(model.get("viewport")).toEqual({});
        expect(events).toEqual([]);
    });

    it("follows a window that drops its head", () => {
        const { model, append } = setup(1000);
        model.run("viewport.zoom", { axisId: "x", domain: [799_000, 999_000] });
        append(100);
        expect(model.get("viewport").x).toEqual([899_000, 1_099_000]);
    });
});

describe("an append while scrolled back", () => {
    it("leaves the viewport where it is and the series' views as they were", () => {
        const { model, data, engine, append, events } = setup();
        model.run("viewport.zoom", { axisId: "x", domain: [100_000, 300_000] });
        const before = engine.get("view");
        const paths = before.series.map((series) => series.path);
        events.length = 0;
        append(10);
        const after = engine.get("view");
        expect(model.get("viewport").x).toEqual([100_000, 300_000]);
        expect(model.get("follow")).toEqual([]);
        expect(events).toEqual([]);
        // nothing of the picture changed: the same series objects, no geometry made again
        expect(after.series).toBe(before.series);
        expect(engine.get("view-stats").recomputedSeries).toBe(0);
        expect(after.series.map((series) => series.path)).toEqual(paths);
        // an update of the last point, out of view, changes nothing either
        data.update("a", { y: 1 });
        expect(engine.get("view").series).toBe(before.series);
    });

    it("draws the new points once the viewport reaches them", () => {
        const { model, data, engine, append } = setup();
        model.run("viewport.zoom", { axisId: "x", domain: [100_000, 300_000] });
        engine.get("view");
        append(10);
        data.update("a", { y: 49 });
        engine.get("view");
        model.run("viewport.zoom", {
            axisId: "x",
            domain: [1_000_000, 1_009_000],
        });
        const series = engine.get("view").series[0];
        // ten points and the one before the range
        expect(series?.length).toBe(11);
        const yScale = engine.get("view").axisBy.y?.scale as LinearScale;
        expect(series?.points[series.length * 2 - 1]).toBeCloseTo(
            yScale.map(49),
        );
    });

    it("brings the viewport back inside the data when what it showed was dropped", () => {
        const { model, append } = setup(1000);
        model.run("viewport.zoom", { axisId: "x", domain: [0, 200_000] });
        append(100);
        // what is left of it still shows: nothing moved more than the data did
        expect(model.get("viewport").x).toEqual([100_000, 300_000]);
        append(500);
        expect(model.get("viewport").x).toEqual([600_000, 800_000]);
        expect(model.get("follow")).toEqual([]);
    });
});

describe("an append during a gesture", () => {
    it("does not move the viewport under a pressed pointer; the policy applies when it is released", () => {
        const { model, fake, element, append } = setup();
        model.run("viewport.zoom", { axisId: "x", domain: [799_000, 999_000] });
        element.dispatchEvent(
            input("pointerdown", { clientX: 500, clientY: 200 }),
        );
        append(10);
        expect(model.get("viewport").x).toEqual([799_000, 999_000]);
        // dragging against the data's end: the domain stays, and still follows
        element.dispatchEvent(
            input("pointermove", { clientX: 400, clientY: 200 }),
        );
        fake.frame();
        append(10);
        const during = model.get("viewport").x;
        expect((during?.[1] ?? 0) - (during?.[0] ?? 0)).toBe(200_000);
        expect(during?.[1]).toBeLessThan(1_019_000);
        element.dispatchEvent(
            input("pointerup", { clientX: 400, clientY: 200 }),
        );
        expect(model.get("follow")).toEqual(["x"]);
        expect(model.get("viewport").x).toEqual([819_000, 1_019_000]);
    });

    it("stays where a drag away from the end left it", () => {
        const { model, fake, element, append } = setup();
        model.run("viewport.zoom", { axisId: "x", domain: [799_000, 999_000] });
        element.dispatchEvent(
            input("pointerdown", { clientX: 500, clientY: 200 }),
        );
        // towards the right: earlier data comes into view
        element.dispatchEvent(
            input("pointermove", { clientX: 594, clientY: 200 }),
        );
        fake.frame();
        const dragged = model.get("viewport").x;
        expect(dragged).toEqual([779_000, 979_000]);
        append(10);
        expect(model.get("viewport").x).toBe(dragged);
        element.dispatchEvent(
            input("pointermove", { clientX: 688, clientY: 200 }),
        );
        fake.frame();
        expect(model.get("viewport").x).toEqual([759_000, 959_000]);
        append(10);
        element.dispatchEvent(
            input("pointerup", { clientX: 688, clientY: 200 }),
        );
        expect(model.get("viewport").x).toEqual([759_000, 959_000]);
        expect(model.get("follow")).toEqual([]);
        append(10);
        expect(model.get("viewport").x).toEqual([759_000, 959_000]);
    });

    it("waits for a wheel zoom to end", () => {
        const { model, fake, element, engine, append } = setup();
        model.run("viewport.zoom", { axisId: "x", domain: [799_000, 999_000] });
        // a following axis zooms around its end, wherever the pointer is
        element.dispatchEvent(
            input("wheel", { clientX: 400, clientY: 200, deltaY: -100 }),
        );
        fake.frame();
        const zoomed = model.get("viewport").x;
        expect(zoomed?.[1]).toBe(999_000);
        expect(engine.is("zooming")).toBe(true);
        append(10);
        expect(model.get("viewport").x).toEqual(zoomed);
        fake.advance(200);
        expect(engine.is("zooming")).toBe(false);
        expect(model.get("viewport").x?.[1]).toBe(1_009_000);
        expect(model.get("follow")).toEqual(["x"]);
        // scrolled back, a zoom is around the pointer again
        model.run("viewport.pan", { axisId: "x", by: -100_000 });
        const [start, end] = model.get("viewport").x ?? [0, 0];
        element.dispatchEvent(
            input("wheel", { clientX: 520, clientY: 200, deltaY: -100 }),
        );
        fake.frame();
        const [nextStart, nextEnd] = model.get("viewport").x ?? [0, 0];
        expect(nextStart).toBeGreaterThan(start);
        expect(nextEnd).toBeLessThan(end);
    });

    it("keeps following through a wheel zoom the data grows under", () => {
        // found in review: a wheel step after an append zoomed around the end the domain had,
        // now short of the data's, and the axis stopped following for good
        const { model, fake, element, append } = setup();
        model.run("viewport.zoom", { axisId: "x", domain: [799_000, 999_000] });
        const wheel = () => {
            element.dispatchEvent(
                input("wheel", { clientX: 400, clientY: 200, deltaY: -100 }),
            );
            fake.frame();
        };
        wheel();
        append(10);
        wheel();
        append(10);
        wheel();
        // still around its end, and still not moved under the gesture
        const during = model.get("viewport").x;
        expect(during?.[1]).toBe(999_000);
        fake.advance(200);
        const ended = model.get("viewport").x;
        expect(ended?.[1]).toBe(1_019_000);
        expect((ended?.[1] ?? 0) - (ended?.[0] ?? 0)).toBeCloseTo(
            (during?.[1] ?? 0) - (during?.[0] ?? 0),
        );
        expect(model.get("follow")).toEqual(["x"]);
        append(10);
        expect(model.get("viewport").x?.[1]).toBe(1_029_000);
        // scrolled back, a wheel zoom the data grows under stays scrolled back
        model.run("viewport.pan", { axisId: "x", by: -100_000 });
        wheel();
        append(10);
        wheel();
        fake.advance(200);
        expect(model.get("follow")).toEqual([]);
        expect(model.get("viewport").x?.[1]).toBeLessThan(1_000_000);
    });
});

describe("an append older than the last point", () => {
    it("is refused with a result and changes nothing the engine shows", () => {
        const { data, engine, events } = setup();
        const view = engine.get("view");
        const changes: string[] = [];
        engine.subscribe((change) => changes.push(change));
        const result = data.append("a", { x: [998_000], y: [1] });
        expect(result).toMatchObject({
            ok: false,
            error: { code: "refused", path: "/x/0" },
        });
        expect(engine.get("view")).toBe(view);
        expect(engine.get("announcement")).toBeNull();
        expect(changes).toEqual([]);
        expect(events).toEqual([]);
    });
});

describe("the points the app holds, when the head is dropped", () => {
    it("moves the focused point and the selection with their data, and lets go the dropped ones", () => {
        const { model, data, engine, events } = setup(1000);
        model.run("point.focus", { seriesId: "a", index: 500 });
        model.run("selection.set", {
            points: [
                { seriesId: "a", index: 10 },
                { seriesId: "a", index: 600 },
                { seriesId: "b", index: 600 },
            ],
        });
        const focused = engine.get("focused-point");
        const said = engine.get("announcement");
        events.length = 0;
        const more = new Float64Array(100).map((_, i) => (1000 + i) * 1000);
        data.append("a", { x: more, y: new Float64Array(100) });
        expect(model.get("focused-point")).toEqual({
            seriesId: "a",
            index: 400,
        });
        expect(model.get("selection")).toEqual([
            { seriesId: "a", index: 500 },
            { seriesId: "b", index: 600 },
        ]);
        // the same point: its values did not move
        expect(engine.get("focused-point")).toMatchObject({
            index: 400,
            x: focused?.x,
            y: focused?.y,
        });
        expect(events.map((event) => [event.command, event.payload])).toEqual([
            ["points.shift", { seriesId: "a", by: -100 }],
        ]);
        expect(events[0]?.meta).toBe(DATA_META);
        // moving the references is not a focus change to say (the data itself is announced)
        expect(engine.get("announcement")).not.toBe(said);
        expect(engine.get("announcement")?.kind).toBe("data");
        // the focused point's turn to leave
        data.append("a", {
            x: new Float64Array(450).map((_, i) => 3_000_000 + i),
            y: new Float64Array(450),
        });
        expect(model.get("focused-point")).toBeNull();
        expect(model.get("focus")).toEqual({ level: "series", seriesId: "a" });
        expect(model.get("selection")).toEqual([
            { seriesId: "a", index: 50 },
            { seriesId: "b", index: 600 },
        ]);
    });

    it("keeps no record of a deleted series' head", () => {
        const { model, data } = setup(1000);
        model.run("point.focus", { seriesId: "a", index: 500 });
        data.append("a", { x: [1_000_000], y: [0] });
        expect(pointShiftsOf(model).has("a")).toBe(true);
        data.delete("a");
        expect(pointShiftsOf(model).has("a")).toBe(false);
        // set again and dropping its head, it is moved as a new series
        data.set("a", {
            x: new Float64Array(1000).map((_, i) => i),
            y: new Float64Array(1000),
        });
        model.run("point.focus", { seriesId: "a", index: 500 });
        data.append("a", { x: [2000, 2001], y: [0, 0] });
        expect(model.get("focused-point")).toEqual({
            seriesId: "a",
            index: 498,
        });
    });

    it("moves them once when two engines show one model", () => {
        const { model, data, fake } = setup(1000);
        const second = createChartEngine({ model, data, host: fake.host });
        const stop = second.subscribe(() => {});
        model.run("point.focus", { seriesId: "a", index: 500 });
        data.append("a", { x: [1_000_000, 1_001_000], y: [0, 0] });
        expect(model.get("focused-point")).toEqual({
            seriesId: "a",
            index: 498,
        });
        stop();
    });

    it("leaves them alone when the app replaces the data itself (set): it runs points.shift with what it knows", () => {
        const { model, data } = setup(1000);
        model.run("point.focus", { seriesId: "a", index: 500 });
        const stored = data.get("a");
        data.set("a", {
            x: stored?.x.slice(100) as Float64Array,
            y: stored?.y.slice(100) as Float64Array,
        });
        expect(model.get("focused-point")).toEqual({
            seriesId: "a",
            index: 500,
        });
        model.run("points.shift", { seriesId: "a", by: -100 });
        expect(model.get("focused-point")).toEqual({
            seriesId: "a",
            index: 400,
        });
    });

    it("keeps the hover on the point under the pointer, by its index in the data as it is now", () => {
        const { model, data, engine, append } = setup(1000);
        // scrolled back: the data under the pointer does not move
        model.run("viewport.zoom", { axisId: "x", domain: [400_000, 600_000] });
        engine.run("hover-at", { x: 520, y: 200 });
        const before = engine.get("hover")?.target;
        expect(before?.x).toBe(500_000);
        expect(before?.index).toBe(500);
        const changes: string[] = [];
        engine.subscribe((change) => changes.push(change));
        append(100);
        const after = engine.get("hover")?.target;
        // the same point, 100 places down, without waiting for a frame
        expect(after).toMatchObject({ x: 500_000, index: 400, px: before?.px });
        expect(data.get(after?.seriesId ?? "")?.x[400]).toBe(500_000);
        expect(changes).toContain("hover");
    });

    it("re-targets the hover when the data moved under a resting pointer", () => {
        const { engine, data, append } = setup();
        engine.run("hover-at", { x: 520, y: 200 });
        const before = engine.get("hover")?.target;
        append(500);
        const after = engine.get("hover")?.target;
        // the axis grew by half: another point is under the same pixel
        expect(after?.px).toBeCloseTo(520, 0);
        expect(after?.x).toBeGreaterThan(before?.x ?? 0);
        expect(data.get(after?.seriesId ?? "")?.x[after?.index ?? 0]).toBe(
            after?.x,
        );
    });
});

describe("the data announcement", () => {
    it("is a record of what the stream did: said at once, then at most once per interval, the newest state", () => {
        const { data, engine, fake } = setup();
        const said: unknown[] = [];
        engine.subscribe((change) => {
            if (change === "announcement")
                said.push(engine.get("announcement"));
        });
        data.append("a", { x: [1_000_000, 1_001_000], y: [3, 4] });
        expect(said).toEqual([
            {
                kind: "data",
                series: [
                    {
                        seriesId: "a",
                        appended: 2,
                        dropped: 0,
                        length: 1002,
                        x: 1_001_000,
                        y: 4,
                    },
                ],
                meta: DATA_META,
            },
        ]);
        // a burst inside the interval waits, and is one record
        fake.advance(1000);
        data.append("a", { x: [1_002_000], y: [5] });
        data.append("b", { x: [1_000_000], y: [7] });
        data.update("a", { y: 6 });
        fake.advance(3999);
        expect(said).toHaveLength(1);
        data.append("a", { x: [1_003_000], y: [8] });
        fake.advance(1);
        expect(said).toHaveLength(2);
        expect(said[1]).toEqual({
            kind: "data",
            series: [
                {
                    seriesId: "a",
                    appended: 2,
                    dropped: 0,
                    length: 1004,
                    x: 1_003_000,
                    y: 8,
                },
                {
                    seriesId: "b",
                    appended: 1,
                    dropped: 0,
                    length: 1001,
                    x: 1_000_000,
                    y: 7,
                },
            ],
            meta: DATA_META,
        });
        // nothing waits: nothing more is said
        fake.advance(20_000);
        expect(said).toHaveLength(2);
        // long after the last one: at once again
        data.append("a", { x: [1_004_000], y: [9] });
        expect(said).toHaveLength(3);
    });

    it("counts the points a window dropped, takes its interval from the engine, and can be off", () => {
        const every = setup(1000, { announceData: 0 });
        every.append(10);
        every.append(10);
        expect(every.engine.get("announcement")).toMatchObject({
            kind: "data",
            series: [
                { seriesId: "c", appended: 10, dropped: 10, length: 1000 },
            ],
        });
        const off = setup(1000, { announceData: false });
        off.append(10);
        expect(off.engine.get("announcement")).toBeNull();
        // replacing a series is the app's own change: not a stream
        const replaced = setup();
        replaced.data.set("a", { x: [0], y: [0] });
        expect(replaced.engine.get("announcement")).toBeNull();
    });
});

describe("a chart inferred with its extents left to the data", () => {
    it("streams: its axes follow the store as it grows and drops", () => {
        const table = createDataTable({
            time: [new Date(0), new Date(1000), new Date(2000)],
            value: [5, 7, 6],
        });
        const spec: ChartSpec = {
            series: [{ kind: "line", x: "time", y: "value" }],
            extents: "data",
        };
        const document = inferChart(spec, table);
        const data = createChartData({ maxLength: 4 });
        expect(fillChartData(data, spec, table).ok).toBe(true);
        const model = createChartModel(document, {
            extentOf: dataExtentOf(data),
        });
        const fake = createFakeHost();
        const engine = createChartEngine({ model, data, host: fake.host });
        engine.adapter.attach(fakeElement());
        const [series] = model.get("chart-state").series;
        const id = series?.id ?? "";
        expect(engine.get("view").axisBy.x?.domain).toEqual([0, 2000]);
        data.append(id, { x: [new Date(3000), new Date(4000)], y: [20, 8] });
        const view = engine.get("view");
        expect(view.axisBy.x?.domain).toEqual([1000, 4000]);
        // a nice axis around the values that are left (7, 6, 20, 8)
        expect(view.axisBy.y?.domain[0]).toBeLessThanOrEqual(6);
        expect(view.axisBy.y?.domain[1]).toBeGreaterThanOrEqual(20);
        expect(view.series[0]?.length).toBe(4);
        data.append(id, { x: [5000, 6000, 7000], y: [1, 2, 3] });
        expect(engine.get("view").axisBy.y?.domain[1]).toBeLessThan(20);
    });
});

describe("the cost of an append through the engine, in values read and written", () => {
    const LINE: ChartDocument = {
        version: 1,
        axes: [
            { id: "x", dimension: "x", scale: "time" },
            { id: "y", dimension: "y", scale: "linear" },
        ],
        series: [{ id: "a", kind: "line", xAxisId: "x", yAxisId: "y" }],
    };

    /**
     * The append path's work for `k` points on a drawn series of `n` (store, extent, block
     * index, the view's path read): the series is full, so each append also drops `k` points.
     */
    const workOf = (n: number, k: number) => {
        const data = createChartData({ maxLength: n });
        const model = createChartModel(LINE, { extentOf: dataExtentOf(data) });
        let value = 0;
        const walk = (count: number, from: number) => ({
            x: new Float64Array(count).map((_, i) => from + i),
            y: new Float64Array(count).map(() => {
                value += Math.sin(value * 12.9898 + from) * 0.5 + 0.01;
                return value;
            }),
        });
        data.set("a", walk(n, 0));
        const fake = createFakeHost();
        const engine = createChartEngine({ model, data, host: fake.host });
        engine.adapter.attach(fakeElement());
        engine.run("hover-at", { x: 500, y: 200 });
        const draw = () => {
            const [series] = engine.get("view").series;
            expect(series?.downsampled).toBe(true);
            return series?.path.length ?? 0;
        };
        draw();
        // twice before counting: the columns' move to arrays with room, the window's sliding
        // extent and the block index are made once per series
        data.append("a", walk(k, n));
        draw();
        data.append("a", walk(k, n + k));
        draw();
        streamWork.read = 0;
        streamWork.written = 0;
        data.append("a", walk(k, n + 2 * k));
        expect(draw()).toBeGreaterThan(0);
        expect(engine.get("hover")?.target?.seriesId).toBe("a");
        return streamWork.read + streamWork.written;
    };

    it("is the same for 200 000 points and for 1 600 000, and in proportion to the points appended", () => {
        const small = workOf(200_000, 128);
        const large = workOf(1_600_000, 128);
        expect(large).toBe(small);
        expect(small).toBeLessThanOrEqual(128 * 20);
        const more = workOf(200_000, 1280);
        expect(more).toBeLessThanOrEqual(1280 * 20);
        expect(more).toBeGreaterThan(small);
    });
});
