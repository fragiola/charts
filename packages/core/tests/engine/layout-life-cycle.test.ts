// The life cycle of what the pipeline keeps per layout (Epic #16, Issue #15): the buffers, the one
// index over them and the layout's key, through the changes a chart lives through: its data
// replaced, appended to and deleted, its series added, moved, changed and removed by commands,
// its plot resized. Each test counts layout runs and compares objects; none measures a time.
// The cartesian series first (their buffers are the store's own columns), then a `ChartLayout`
// with a `layoutKey` (docs/chart-layout.md is the contract these tests hold).
import { describe, expect, it } from "vitest";
import { cartesianTransform } from "../../src/coord/cartesian-transform.ts";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { dataExtentOf } from "../../src/data/data-extent-of.ts";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import type { SeriesView } from "../../src/engine/engine-types.ts";
import type { ChartLayout, LayoutInput } from "../../src/marks/chart-layout.ts";
import { isBufferView } from "../../src/marks/create-buffer-view.ts";
import { createMarkBuffersBuilder } from "../../src/marks/create-mark-buffers-builder.ts";
import type { MarkBuffers } from "../../src/marks/mark-buffers.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";
import { createFixture } from "../fixtures/chart.ts";
import { createFakeHost, fakeElement, input } from "../fixtures/fake-host.ts";

const INSETS = { top: 10, bottom: 30, start: 50, end: 10 };

function cartesian() {
    const { model, data } = createFixture();
    const fake = createFakeHost();
    const engine = createChartEngine({ model, data, host: fake.host });
    engine.adapter.setLayout({ insets: INSETS });
    const element = fakeElement();
    engine.adapter.attach(element);
    const series = (id: string) =>
        engine.get("view").series.find((entry) => entry.seriesId === id);
    const buffers = () =>
        Object.fromEntries(
            engine
                .get("view")
                .series.map((entry) => [entry.seriesId, entry.buffers]),
        );
    const runs = () => {
        engine.get("view");
        return engine.get("view-stats").layoutRuns;
    };
    return { model, data, fake, engine, element, series, buffers, runs };
}

const xsOf = (series: SeriesView | undefined) => {
    const run = series?.buffers.runs[0];
    return run?.kind === "polyline"
        ? run.xs
        : run?.kind === "circle"
          ? run.cx
          : undefined;
};

describe("the cartesian series' buffers, as the chart changes", () => {
    it("a series added by a command is the only one laid out; the others keep their buffers", () => {
        const { model, data, buffers, runs, series } = cartesian();
        const before = buffers();
        const ran = runs();
        const x = Float64Array.from({ length: 50 }, (_, i) => i * 1000);
        data.set("d", { x, y: x.map((value) => value / 1000) });
        // (its data alone is no series: nothing is laid out for it)
        expect(runs()).toBe(ran);
        expect(
            model.run("series.add", {
                id: "d",
                kind: "scatter",
                xAxisId: "x",
                yAxisId: "y2",
                index: 1,
            }).ok,
        ).toBe(true);
        expect(runs()).toBe(ran + 1);
        const after = buffers();
        expect(Object.keys(after)).toEqual(["a", "d", "b", "c"]);
        for (const id of ["a", "b", "c"]) expect(after[id]).toBe(before[id]);
        expect(xsOf(series("d"))).toBe(x);
        // the place among the series is 1-based, and the ones after it moved
        expect(series("d")?.index).toBe(2);
        expect(series("b")?.index).toBe(3);
    });

    it("a series removed, moved or hidden lays nothing out", () => {
        const { model, buffers, runs, series } = cartesian();
        const before = buffers();
        const ran = runs();
        model.run("series.move", { seriesId: "c", index: 0 });
        expect(Object.keys(buffers())).toEqual(["c", "a", "b"]);
        expect(series("c")?.index).toBe(1);
        model.run("series.hide", { seriesId: "a" });
        expect(Object.keys(buffers())).toEqual(["c", "b"]);
        model.run("series.show", { seriesId: "a" });
        model.run("series.remove", { seriesId: "b" });
        const after = buffers();
        expect(Object.keys(after)).toEqual(["c", "a"]);
        expect(after.a).toBe(before.a);
        expect(after.c).toBe(before.c);
        expect(runs()).toBe(ran);
    });

    it("a series whose kind or curve changes gets buffers of its own once, and its old ones back without a layout", () => {
        const { model, buffers, runs, series } = cartesian();
        const before = buffers();
        const ran = runs();
        model.run("series.set", { seriesId: "a", kind: "scatter" });
        expect(series("a")?.buffers.runs[0]?.kind).toBe("circle");
        expect(runs()).toBe(ran + 1);
        model.run("series.set", { seriesId: "b", curve: "monotone" });
        expect(series("b")?.buffers).not.toBe(before.b);
        expect(runs()).toBe(ran + 2);
        // back to what they were: the buffers made for these columns are still there
        model.run("series.set", { seriesId: "a", kind: "line" });
        model.run("series.set", { seriesId: "b", curve: null });
        const after = buffers();
        expect(after.a).toBe(before.a);
        expect(after.b).toBe(before.b);
        expect(after.c).toBe(before.c);
        expect(runs()).toBe(ran + 2);
    });

    it("replaced data gives the series new buffers over the new columns; nothing reads the old ones", () => {
        const { data, buffers, runs, series, engine, element, fake } =
            cartesian();
        const before = buffers();
        const ran = runs();
        const old = data.get("a");
        const x = Float64Array.from({ length: 10 }, (_, i) => i * 100_000);
        const y = Float64Array.from({ length: 10 }, (_, i) => (i % 2) * 10);
        data.set("a", { x, y });
        expect(runs()).toBe(ran + 1);
        const after = buffers();
        expect(after.a).not.toBe(before.a);
        expect(after.b).toBe(before.b);
        expect(after.c).toBe(before.c);
        expect(xsOf(series("a"))).toBe(x);
        expect(xsOf(series("a"))).not.toBe(old?.x);
        // the hover answers from the data as it is now: no index of the ten points is past them
        const view = engine.get("view");
        const point = view.series.find((entry) => entry.seriesId === "a");
        element.dispatchEvent(
            input("pointermove", {
                clientX: point?.points[18] as number,
                clientY: point?.points[19] as number,
            }),
        );
        fake.frame();
        expect(engine.get("hover")?.target).toMatchObject({
            seriesId: "a",
            index: 9,
        });
    });

    it("an append lays out the series it grew, and only it", () => {
        const { data, buffers, runs, series } = cartesian();
        const before = buffers();
        const ran = runs();
        data.append("b", {
            x: Float64Array.of(1_000_000, 1_001_000),
            y: Float64Array.of(1, 2),
        });
        expect(runs()).toBe(ran + 1);
        const after = buffers();
        expect(after.a).toBe(before.a);
        expect(after.c).toBe(before.c);
        const run = after.b?.runs[0];
        if (run?.kind !== "polyline") throw new Error("no polyline");
        expect(run.xs).toBe(data.get("b")?.x);
        expect([...run.markStart]).toEqual([0, 1002]);
        expect(series("b")?.length).toBeGreaterThan(0);
    });

    it("a series whose data is deleted is drawn empty, and drawn again when it comes back", () => {
        const { data, runs, series } = cartesian();
        runs();
        data.delete("a");
        // (a painter reads the buffers of every series in the view: none, not a throw)
        expect(series("a")?.length).toBe(0);
        expect(series("a")?.buffers.count).toBe(0);
        expect(series("a")?.bars).toEqual([]);
        const x = Float64Array.of(0, 1000);
        data.set("a", { x, y: Float64Array.of(1, 2) });
        expect(xsOf(series("a"))).toBe(x);
        expect(series("a")?.length).toBe(2);
    });

    it("a plot resize and a viewport step keep every series' buffers", () => {
        const { model, buffers, runs, fake } = cartesian();
        const before = buffers();
        const ran = runs();
        fake.resize({ width: 640, height: 300 });
        model.run("viewport.zoom", { axisId: "x", domain: [100_000, 400_000] });
        const after = buffers();
        for (const id of ["a", "b", "c"]) expect(after[id]).toBe(before[id]);
        expect(runs()).toBe(ran);
    });
});

/**
 * A layout with a level of detail: a rect per point of every visible series in data space, one
 * point in `step` where the x axis shows more than `coarseAbove` of them. Its `layoutKey` is the
 * step, so a zoom within a level is a transform and crossing it runs the layout once.
 */
function levelLayout(calls: { buffers: number; keys: number }) {
    const stepOf = ({ axisBy }: LayoutInput) => {
        const [from, to] = axisBy.x?.domain ?? [0, 0];
        return Math.abs(to - from) > 500 ? 10 : 1;
    };
    /** the buffers of a step over the same data and series: made once (a layout's own cache) */
    let kept: { key: readonly unknown[]; buffers: MarkBuffers } | undefined;
    const layout: ChartLayout = {
        family: "test-levels",
        layoutKey: (input) => {
            calls.keys += 1;
            return [stepOf(input)];
        },
        buffers: (input) => {
            calls.buffers += 1;
            const { state, data, plot } = input;
            const step = stepOf(input);
            const key = [state.series, data.revision(), step];
            if (!kept || key.some((part, i) => part !== kept?.key[i])) {
                const builder = createMarkBuffersBuilder();
                for (const series of state.series) {
                    if (series.hidden) continue;
                    const stored = data.get(series.id);
                    if (!stored) continue;
                    for (let i = 0; i < stored.length; i += step) {
                        const x = stored.x[i] as number;
                        const y = stored.y[i] as number;
                        builder.mark(series.id, i, x, y, y).rect(x, 0, step, y);
                    }
                }
                kept = { key, buffers: builder.finish() };
            }
            return {
                buffers: kept.buffers,
                frame: { ...plot, cx: 0, cy: 0, radius: 0, innerRadius: 0 },
            };
        },
        transform: ({ axisBy }) => cartesianTransform(axisBy, "x", "y"),
        extent: (axisId) => (axisId === "x" ? [0, 1000] : [0, 10]),
    };
    return layout;
}

function leveled() {
    const calls = { buffers: 0, keys: 0 };
    const layout = levelLayout(calls);
    const data = createChartData();
    const values = (length: number, scale = 1) => ({
        x: Float64Array.from({ length }, (_, i) => i),
        y: Float64Array.from({ length }, (_, i) => 1 + ((i * scale) % 9)),
    });
    data.set("one", values(1000));
    data.set("two", values(1000, 2));
    const model = createChartModel(
        {
            version: 1,
            axes: [
                { id: "x", dimension: "x", scale: "linear" },
                { id: "y", dimension: "y", scale: "linear" },
            ],
            series: [
                { id: "one", kind: "layout", xAxisId: "x", yAxisId: "y" },
                { id: "two", kind: "layout", xAxisId: "x", yAxisId: "y" },
            ],
        },
        {
            extentOf: (axisId, state) =>
                layout.extent?.(axisId, state, data) ??
                dataExtentOf(data)(axisId, state),
        },
    );
    const fake = createFakeHost();
    const engine = createChartEngine({ model, data, host: fake.host, layout });
    engine.adapter.setLayout({ insets: INSETS });
    const element = fakeElement();
    engine.adapter.attach(element);
    const view = () => {
        const layoutView = engine.get("view").layout;
        if (!layoutView || !isBufferView(layoutView))
            throw new Error("no buffer view");
        return layoutView;
    };
    view();
    return { calls, model, data, fake, engine, element, view, values };
}

describe("a layout's key, buffers and index, as the chart changes", () => {
    it("runs once at the first size, and not for what places no mark: hover, focus, selection, brush", () => {
        const { calls, model, engine, element, fake, view } = leveled();
        expect(calls.buffers).toBe(1);
        const first = view();
        expect(first.buffers.count).toBe(200);
        element.dispatchEvent(
            input("pointermove", { clientX: 300, clientY: 200 }),
        );
        fake.frame();
        model.run("point.focus", { seriesId: "one", index: 10 });
        model.run("selection.set", {
            points: [{ seriesId: "two", index: 20 }],
        });
        model.run("brush.set", { ranges: [{ axisId: "x", range: [10, 90] }] });
        model.run("brush.clear", {});
        expect(view()).toBe(first);
        expect(calls.buffers).toBe(1);
        expect(engine.get("view-stats").layoutRuns).toBe(1);
    });

    it("a viewport step within its key is a transform over the same buffers and index; crossing it runs the layout once", () => {
        const { calls, model, view } = leveled();
        const first = view();
        model.run("viewport.zoom", { axisId: "x", domain: [100, 900] });
        view();
        model.run("viewport.zoom", { axisId: "x", domain: [200, 800] });
        const stepped = view();
        expect(calls.buffers).toBe(1);
        expect(stepped).not.toBe(first);
        expect(stepped.buffers).toBe(first.buffers);
        expect(stepped.index).toBe(first.index);
        // the key is asked at each step (it is how the layout says a level was crossed)
        expect(calls.keys).toBeGreaterThanOrEqual(3);
        // 500 points in view: every point
        model.run("viewport.zoom", { axisId: "x", domain: [300, 700] });
        const fine = view();
        expect(calls.buffers).toBe(2);
        expect(fine.buffers).not.toBe(first.buffers);
        expect(fine.buffers.count).toBe(2000);
        expect(fine.index).not.toBe(first.index);
        model.run("viewport.zoom", { axisId: "x", domain: [350, 650] });
        expect(calls.buffers).toBe(2);
        expect(view().index).toBe(fine.index);
        // back across: the layout runs again (the engine keeps one layout, the last)
        model.run("viewport.reset", {});
        expect(view().buffers.count).toBe(200);
        expect(calls.buffers).toBe(3);
    });

    it("answers hits and points from the buffers of the level shown", () => {
        const { model, view } = leveled();
        // one point in ten: point 5 has no mark, point 10 has
        expect(view().markOf({ seriesId: "one", index: 5 })).toBeUndefined();
        expect(view().markOf({ seriesId: "one", index: 10 })?.index).toBe(10);
        model.run("viewport.zoom", { axisId: "x", domain: [0, 100] });
        const fine = view();
        const mark = fine.markOf({ seriesId: "one", index: 5 });
        expect(mark?.index).toBe(5);
        if (mark?.shape.type !== "rect") throw new Error("no rect");
        const hit = fine.hit(
            mark.shape.x + mark.shape.width / 2,
            mark.shape.y + mark.shape.height / 2,
        );
        expect(hit?.index).toBe(5);
    });

    it("runs once for each change of the series: added, moved, changed, hidden, removed", () => {
        const { calls, model, data, view, values } = leveled();
        const steps: [string, unknown, number][] = [
            [
                "series.add",
                { id: "three", kind: "layout", xAxisId: "x", yAxisId: "y" },
                300,
            ],
            ["series.move", { seriesId: "three", index: 0 }, 300],
            ["series.hide", { seriesId: "one" }, 200],
            ["series.show", { seriesId: "one" }, 300],
            ["series.set", { seriesId: "two", curve: "monotone" }, 300],
            ["series.remove", { seriesId: "two" }, 200],
        ];
        // (new data is a layout too, though no series draws it yet: the key is the store's revision)
        data.set("three", values(1000, 3));
        view();
        expect(calls.buffers).toBe(2);
        let expected = 2;
        for (const [command, payload, count] of steps) {
            const previous = view();
            expect(
                model.run(command as "series.hide", payload as never).ok,
            ).toBe(true);
            const next = view();
            expected += 1;
            expect(calls.buffers).toBe(expected);
            expect(next.buffers.count).toBe(count);
            expect(next.index).not.toBe(previous.index);
        }
        // the moved series is drawn first: its marks come first in drawing order
        expect(view().marks[0]?.seriesId).toBe("three");
        // the removed series has no mark, and the hit no longer answers it
        expect(view().markOf({ seriesId: "two", index: 0 })).toBeUndefined();
        expect(view().marks.some((mark) => mark.seriesId === "two")).toBe(
            false,
        );
    });

    it("runs once when its data is replaced or grows, and lets go of the marks of the data that was", () => {
        const { calls, model, data, view, values, engine } = leveled();
        model.run("point.focus", { seriesId: "one", index: 990 });
        expect(engine.get("focused-point")).toMatchObject({ index: 990 });
        const first = view();
        data.set("one", values(500));
        const replaced = view();
        expect(calls.buffers).toBe(2);
        expect(replaced.index).not.toBe(first.index);
        expect(replaced.buffers.count).toBe(150);
        expect(
            replaced.markOf({ seriesId: "one", index: 990 }),
        ).toBeUndefined();
        // the focused point is past the data as it is now: not focused, and nothing throws
        expect(engine.get("focused-point")).toBeNull();
        data.append("one", {
            x: Float64Array.of(500, 501),
            y: Float64Array.of(3, 4),
        });
        expect(view().buffers.count).toBe(151);
        expect(calls.buffers).toBe(3);
        data.delete("two");
        expect(view().buffers.count).toBe(51);
        expect(calls.buffers).toBe(4);
    });

    it("runs once for a new plot or direction, and never at no size", () => {
        const { calls, engine, fake, view } = leveled();
        fake.resize({ width: 640, height: 300 });
        view();
        expect(calls.buffers).toBe(2);
        engine.adapter.setLayout({ direction: "rtl" });
        view();
        expect(calls.buffers).toBe(3);
        // a collapsed element places nothing; the last layout is the one shown again after it
        fake.resize({ width: 0, height: 0 });
        expect(engine.get("view").layout).toBeUndefined();
        expect(calls.buffers).toBe(3);
        fake.resize({ width: 640, height: 300 });
        view();
        expect(calls.buffers).toBe(3);
    });

    it("keeps the index when a layout that ran again hands the same buffers", () => {
        const { calls, model, view } = leveled();
        const first = view();
        // a change of the series' descriptors that places no mark anew: this layout's own
        // cache answers the same buffers, so the engine keeps their index and point lookup
        first.index.build();
        model.run("axis.set", { axisId: "y", nice: true });
        const next = view();
        expect(calls.buffers).toBe(2);
        expect(next.buffers).toBe(first.buffers);
        expect(next.index).toBe(first.index);
        expect(next.index.built).toBe(true);
    });
});
