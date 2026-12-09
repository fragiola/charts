// Mount and destroy, over and over (Epic #16, Issue #15): the engine and every painter are made,
// used and destroyed many times over one model and one data store, and nothing of theirs is left
// behind: no subscription to the model or the data, no listener on the element or the worker, no
// observer or frame on the host, no buffer, vertex array or program on the GPU. The same through
// the changes a chart lives through between the two: series added, moved, changed and removed by
// commands, data replaced and appended, a lost context. Counted, never timed.
import { describe, expect, it } from "vitest";
import { createCanvasPainter } from "../src/canvas/create-canvas-painter.ts";
import { createCrosshairPainter } from "../src/canvas/create-crosshair-painter.ts";
import { createMarksPainter } from "../src/canvas/create-marks-painter.ts";
import { parseCanvasColor } from "../src/canvas/raster-points.ts";
import {
    type ChartData,
    createChartData,
} from "../src/data/create-chart-data.ts";
import { dataExtentOf } from "../src/data/data-extent-of.ts";
import { createChartEngine } from "../src/engine/chart-engine.ts";
import type { ChartDocument } from "../src/model/chart-types.ts";
import {
    type ChartModel,
    createChartModel,
} from "../src/model/create-chart-model.ts";
import { createMarksWebglPainter } from "../src/webgl/create-marks-webgl-painter.ts";
import { createWebglPainter } from "../src/webgl/create-webgl-painter.ts";
import {
    createWorkerPainter,
    type WorkerCanvas,
} from "../src/worker/create-worker-painter.ts";
import { serveWorkerPainter } from "../src/worker/serve-worker-painter.ts";
import type { ToWorker, WorkerPort } from "../src/worker/worker-protocol.ts";
import { fakeCanvas, fakeCanvasHost } from "./fixtures/fake-canvas.ts";
import { fakeGl, fakeWebglCanvas, fakeWebglHost } from "./fixtures/fake-gl.ts";
import { createFakeHost, fakeElement, input } from "./fixtures/fake-host.ts";
import { createTestLayout } from "./fixtures/test-layout.ts";

const ROUNDS = 25;

const DOCUMENT: ChartDocument = {
    version: 1,
    axes: [
        { id: "x", dimension: "x", scale: "linear" },
        { id: "y", dimension: "y", scale: "linear" },
        {
            id: "band",
            dimension: "x",
            scale: "band",
            categories: ["one", "two", "three", "four"],
        },
    ],
    series: [
        { id: "line", kind: "line", xAxisId: "x", yAxisId: "y" },
        {
            id: "area",
            kind: "area",
            xAxisId: "x",
            yAxisId: "y",
            curve: "monotone",
        },
        { id: "dots", kind: "scatter", xAxisId: "x", yAxisId: "y" },
        { id: "bars", kind: "bar", xAxisId: "band", yAxisId: "y" },
    ],
};

const STYLE = {
    "--charts-color": "#ff0000",
    "--charts-point-size": "2",
    "--charts-line-width": "2",
    "--charts-crosshair-color": "#000000",
};

const column = (length: number, of: (i: number) => number) =>
    Float64Array.from({ length }, (_, i) => of(i));

/** The values of a series of `length` points (the bars: one per category). */
const valuesOf = (seriesId: string, length = 2000) =>
    seriesId === "bars"
        ? { x: column(4, (i) => i), y: column(4, (i) => 3 + i) }
        : {
              x: column(length, (i) => i),
              y: column(length, (i) => 5 + Math.sin(i / 40 + seriesId.length)),
          };

/** A model and a data store that count who listens to them. */
function sources(document: ChartDocument = DOCUMENT) {
    const live = { model: 0, data: 0 };
    const counted = <T extends (listener: never) => () => void>(
        subscribe: T,
        key: "model" | "data",
    ) =>
        ((listener: never) => {
            live[key]++;
            const stop = subscribe(listener);
            let stopped = false;
            return () => {
                if (!stopped) live[key]--;
                stopped = true;
                stop();
            };
        }) as T;
    const store = createChartData();
    for (const series of document.series) {
        if (series.id === undefined) continue;
        store.set(series.id, valuesOf(series.id), {
            sorted: series.kind !== "scatter",
        });
    }
    const base = createChartModel(document, { extentOf: dataExtentOf(store) });
    const model = {
        ...base,
        subscribe: counted(base.subscribe, "model"),
    } as ChartModel;
    const data = {
        ...store,
        subscribe: counted(store.subscribe, "data"),
    } as ChartData;
    return { model, data, live };
}

/** An engine on a fake host and element, both counting what is left on them. */
function mount(
    from: Pick<ReturnType<typeof sources>, "model" | "data">,
    options: { layout?: boolean } = {},
) {
    const fake = createFakeHost();
    const engine = createChartEngine({
        model: from.model,
        data: from.data,
        host: fake.host,
        announceData: 1000,
        ...(options.layout ? { layout: createTestLayout() } : {}),
    });
    engine.adapter.setLayout({
        insets: { top: 10, bottom: 30, start: 50, end: 10 },
    });
    const element = fakeElement();
    const detach = engine.adapter.attach(element);
    return { engine, fake, element, detach };
}

/** What a user does to a chart: hover, wheel, drag, keys, and what the app does meanwhile. */
function use(
    chart: ReturnType<typeof mount>,
    { model, data }: Pick<ReturnType<typeof sources>, "model" | "data">,
    round: number,
) {
    const { element, fake } = chart;
    const send = (type: string, fields: Record<string, unknown> = {}) =>
        element.dispatchEvent(
            input(type, { clientX: 400, clientY: 200, ...fields }),
        );
    send("pointermove");
    fake.frame();
    send("wheel", { deltaY: -120 });
    fake.frame();
    send("pointerdown");
    send("pointermove", { clientX: 430 });
    fake.frame();
    send("focus");
    send("keydown", { key: "ArrowRight" });
    // the stream goes on, and the app edits the chart, while a gesture is under way
    data.append("line", {
        x: Float64Array.of(2000 + round),
        y: Float64Array.of(round % 7),
    });
    data.set("dots", valuesOf("dots", 1500 + round), { sorted: false });
    model.run("series.hide", { seriesId: "area" });
    model.run("series.show", { seriesId: "area" });
    send("pointermove", { clientX: 440 });
}

const nothing = { frames: 0, timers: 0, observers: 0 };

describe("the engine, mounted and destroyed over and over", () => {
    it("leaves no subscription, listener, observer, frame or timer, in the middle of a gesture too", () => {
        const from = sources();
        for (let round = 0; round < ROUNDS; round++) {
            const chart = mount(from);
            const stop = chart.engine.subscribe(() => {});
            expect(from.live).toEqual({ model: 1, data: 1 });
            expect(chart.element.listeners).toBeGreaterThan(8);
            use(chart, from, round);
            // a wheel under way, a pointer down, a frame asked for, an announcement waiting
            const held = chart.fake.pending();
            expect(held.frames + held.timers).toBeGreaterThan(0);
            // the two orders an adapter may take
            if (round % 2 === 0) {
                stop();
                chart.detach();
                chart.engine.adapter.destroy();
            } else {
                chart.engine.adapter.destroy();
                chart.detach();
                stop();
            }
            expect(from.live).toEqual({ model: 0, data: 0 });
            expect(chart.element.listeners).toBe(0);
            expect(chart.fake.pending()).toEqual(nothing);
        }
        // every round's commits went through: the model is as it was, but for the stream
        expect(from.model.get("chart-state").series).toHaveLength(4);
        expect(from.data.get("line")?.length).toBe(2000 + ROUNDS);
    });

    it("stops what it had asked the host for when it is destroyed before its element is detached", () => {
        const from = sources();
        const chart = mount(from);
        use(chart, from, 0);
        chart.engine.adapter.destroy();
        // nothing of the destroyed engine runs later: no frame, no wheel's end, no announcement
        expect({ ...chart.fake.pending(), observers: 0 }).toEqual(nothing);
        const state = from.model.get("chart-state");
        // input that still reaches the element (the adapter detaches next) changes nothing
        chart.element.dispatchEvent(
            input("wheel", { deltaY: -120, clientX: 400, clientY: 200 }),
        );
        chart.element.dispatchEvent(
            input("pointermove", { clientX: 300, clientY: 100 }),
        );
        chart.fake.frame();
        chart.fake.advance(10_000);
        expect(from.model.get("chart-state")).toBe(state);
        expect(from.live).toEqual({ model: 0, data: 0 });
        chart.detach();
        expect(chart.element.listeners).toBe(0);
        expect(chart.fake.pending()).toEqual(nothing);
    });

    it("does the same with a layout", () => {
        const from = sources({
            version: 1,
            axes: [],
            series: [
                { id: "one", kind: "layout" },
                { id: "two", kind: "layout" },
            ],
        });
        for (let round = 0; round < ROUNDS; round++) {
            const chart = mount(from, { layout: true });
            const view = chart.engine.get("view").layout;
            expect(view?.marks.length).toBeGreaterThan(0);
            chart.element.dispatchEvent(
                input("pointermove", { clientX: 300, clientY: 200 }),
            );
            chart.fake.frame();
            // the index is built in idle time: asked for, and dropped with the engine
            chart.detach();
            chart.engine.adapter.destroy();
            expect(from.live).toEqual({ model: 0, data: 0 });
            expect(chart.element.listeners).toBe(0);
            expect(chart.fake.pending()).toEqual(nothing);
        }
    });
});

/** A chart's life between mount and destroy: series come, move, change kind and go; data is replaced and grows. */
function churn(
    { model, data }: Pick<ReturnType<typeof sources>, "model" | "data">,
    round: number,
    frame: () => void,
) {
    const id = `extra-${round}`;
    // the series first, its data a frame later: a series with nothing to draw yet is drawn as
    // nothing by every painter
    expect(
        model.run("series.add", {
            id,
            kind: round % 2 ? "line" : "scatter",
            xAxisId: "x",
            yAxisId: "y",
        }).ok,
    ).toBe(true);
    frame();
    data.set(id, valuesOf(id, 1200 + round));
    frame();
    model.run("series.move", { seriesId: id, index: 0 });
    model.run("series.set", {
        seriesId: id,
        kind: round % 2 ? "area" : "line",
    });
    frame();
    data.set("line", valuesOf("line", 1800 + round));
    data.append("area", {
        x: Float64Array.of(10_000 + round),
        y: Float64Array.of(5),
    });
    model.run("viewport.zoom", { axisId: "x", domain: [100, 900 + round] });
    frame();
    model.run("series.hide", { seriesId: "dots" });
    frame();
    model.run("series.show", { seriesId: "dots" });
    model.run("viewport.reset", {});
    expect(model.run("series.remove", { seriesId: id }).ok).toBe(true);
    data.delete(id);
    frame();
}

describe("the canvas painters, mounted and destroyed over and over", () => {
    it("leave no engine listener, host observer or frame: the series painter, the crosshair's and the marks'", () => {
        const from = sources();
        const chart = mount(from);
        for (let round = 0; round < ROUNDS; round++) {
            const page = fakeCanvasHost({ ...STYLE });
            const host = {
                ...page.host,
                parseColor: (value: string) => parseCanvasColor(value),
            };
            const series = fakeCanvas({ pixels: true });
            const cross = fakeCanvas();
            const painters = [
                createCanvasPainter({
                    engine: chart.engine,
                    model: from.model,
                    canvas: series.canvas,
                    host,
                }),
                createCrosshairPainter({
                    engine: chart.engine,
                    canvas: cross.canvas,
                    host,
                }),
            ];
            expect(page.listeners()).toBeGreaterThan(0);
            chart.element.dispatchEvent(
                input("pointermove", { clientX: 400, clientY: 200 }),
            );
            chart.fake.frame();
            churn(from, round, () => {
                chart.fake.frame();
                page.frame();
            });
            // a theme switch asks for a frame; the painters go before it comes
            page.changeTheme({ "--charts-color": "#00ff00" });
            for (const painter of painters) painter.destroy();
            expect(page.listeners()).toBe(0);
            expect(page.pendingFrames()).toBe(0);
            // the engine no longer calls them: a change draws nothing
            series.clear();
            cross.clear();
            from.model.run("viewport.zoom", { axisId: "x", domain: [0, 500] });
            from.model.run("viewport.reset", {});
            chart.fake.frame();
            expect(series.calls).toHaveLength(0);
            expect(cross.calls).toHaveLength(0);
        }
        // only the engine's own element listens to the sources: one subscription each
        expect(from.live).toEqual({ model: 1, data: 1 });
        chart.detach();
        expect(from.live).toEqual({ model: 0, data: 0 });
    });

    it("the marks painter of a layout leaves none either", () => {
        const from = sources({
            version: 1,
            axes: [],
            series: [{ id: "one", kind: "layout" }],
        });
        const chart = mount(from, { layout: true });
        for (let round = 0; round < ROUNDS; round++) {
            const page = fakeCanvasHost();
            const canvas = fakeCanvas();
            const overlay = fakeCanvas();
            const painter = createMarksPainter({
                engine: chart.engine,
                canvas: canvas.canvas,
                overlay: overlay.canvas,
                host: page.host,
                style: () => ({ fill: "red" }),
            });
            from.data.set("one", valuesOf("one", 50 + round));
            page.setRatio(2);
            painter.destroy();
            expect(page.listeners()).toBe(0);
            expect(page.pendingFrames()).toBe(0);
            canvas.clear();
            from.data.set("one", valuesOf("one", 40));
            expect(canvas.calls).toHaveLength(0);
        }
        chart.detach();
        expect(from.live).toEqual({ model: 0, data: 0 });
    });
});

describe("the WebGL painters, mounted and destroyed over and over", () => {
    const none = { buffers: 0, arrays: 0, programs: 0, shaders: 0 };

    it("the series painter frees every buffer, vertex array and program, through series churn and a lost context", () => {
        const from = sources();
        const chart = mount(from);
        for (let round = 0; round < ROUNDS; round++) {
            const gl = fakeGl();
            const page = fakeWebglHost({ ...STYLE }, gl.gl);
            const painter = createWebglPainter({
                engine: chart.engine,
                model: from.model,
                data: from.data,
                canvas: fakeWebglCanvas(),
                host: page.host,
            });
            // four programs (their shaders are freed once linked) and a vertex array each drawn
            expect(gl.live()).toMatchObject({ programs: 4, shaders: 0 });
            const steady = () => gl.live().buffers;
            const before = steady();
            churn(from, round, () => {
                chart.fake.frame();
                page.frame();
            });
            // a series that came and went left no buffer behind
            expect(steady()).toBe(before);
            if (round % 3 === 0) {
                // the context goes with everything on it, and comes back
                page.loseContext();
                gl.forget();
                from.model.run("viewport.zoom", {
                    axisId: "x",
                    domain: [10, 400],
                });
                page.restoreContext();
                expect(painter.get("paint-stats").contextLosses).toBe(1);
                expect(gl.live()).toMatchObject({ programs: 4, shaders: 0 });
                expect(steady()).toBe(before);
                from.model.run("viewport.reset", {});
            }
            page.changeTheme({ "--charts-color": "#00ff00" });
            painter.destroy();
            expect(gl.live()).toEqual(none);
            expect(page.listeners()).toBe(0);
            expect(page.pendingFrames()).toBe(0);
            gl.clear();
            from.model.run("viewport.zoom", { axisId: "x", domain: [0, 500] });
            from.model.run("viewport.reset", {});
            page.restoreContext();
            expect(gl.calls).toHaveLength(0);
        }
        expect(from.live).toEqual({ model: 1, data: 1 });
        chart.detach();
        expect(from.live).toEqual({ model: 0, data: 0 });
    });

    it("the series painter destroyed while its context is lost touches nothing, and holds nothing", () => {
        const from = sources();
        const chart = mount(from);
        const gl = fakeGl();
        const page = fakeWebglHost({ ...STYLE }, gl.gl);
        const painter = createWebglPainter({
            engine: chart.engine,
            model: from.model,
            canvas: fakeWebglCanvas(),
            host: page.host,
        });
        page.loseContext();
        gl.clear();
        painter.destroy();
        expect(gl.calls).toHaveLength(0);
        expect(page.listeners()).toBe(0);
        chart.detach();
    });

    it("the marks painter of a layout frees its buffers, vertex array and programs", () => {
        const from = sources({
            version: 1,
            axes: [],
            series: [{ id: "one", kind: "layout" }],
        });
        const chart = mount(from, { layout: true });
        for (let round = 0; round < ROUNDS; round++) {
            const gl = fakeGl();
            const page = fakeWebglHost({}, gl.gl);
            const painter = createMarksWebglPainter({
                engine: chart.engine,
                canvas: fakeWebglCanvas(),
                host: page.host,
                style: () => ({ fill: "red", stroke: "blue", lineWidth: 1 }),
            });
            const before = gl.live();
            expect(before.buffers).toBeGreaterThan(0);
            // new marks, tessellated and uploaded again: the same buffers, written again
            for (let step = 0; step < 4; step++) {
                from.data.set("one", valuesOf("one", 30 + round + step));
                page.frame();
            }
            expect(gl.live()).toEqual(before);
            if (round % 3 === 0) {
                page.loseContext();
                gl.forget();
                page.restoreContext();
                expect(gl.live()).toEqual(before);
            }
            painter.destroy();
            expect(gl.live()).toEqual(none);
            expect(page.listeners()).toBe(0);
            expect(page.pendingFrames()).toBe(0);
        }
        chart.detach();
        expect(from.live).toEqual({ model: 0, data: 0 });
    });
});

type Listener = (event: { readonly data?: unknown }) => void;

/** A worker stand-in: its messages wait until `flush`, its listeners and its end are counted. */
function worker() {
    const queue: { to: Set<Listener>; data: unknown }[] = [];
    const page = new Map<string, Set<Listener>>();
    const scope = new Set<Listener>();
    const sent: ToWorker[] = [];
    let terminated = 0;
    const listenersOf = (type: string) => {
        const known = page.get(type) ?? new Set<Listener>();
        page.set(type, known);
        return known;
    };
    const pagePort: WorkerPort = {
        postMessage: (data) => {
            sent.push(data as ToWorker);
            queue.push({ to: scope, data });
        },
        addEventListener: (type, listener) => listenersOf(type).add(listener),
        removeEventListener: (type, listener) =>
            listenersOf(type).delete(listener),
        terminate: () => {
            terminated += 1;
        },
    };
    const scopePort: WorkerPort = {
        postMessage: (data) => queue.push({ to: listenersOf("message"), data }),
        addEventListener: (type, listener) => {
            if (type === "message") scope.add(listener);
        },
        removeEventListener: (type, listener) => {
            if (type === "message") scope.delete(listener);
        },
    };
    return {
        page: pagePort,
        scope: scopePort,
        sent,
        flush() {
            while (queue.length > 0) {
                const next = queue.shift();
                for (const listener of [...(next?.to ?? [])])
                    listener({ data: next?.data });
            }
        },
        listeners: () =>
            [...page.values()].reduce((sum, known) => sum + known.size, 0),
        served: () => scope.size,
        terminated: () => terminated,
        /** the series whose values the worker holds: posted and not dropped since */
        held: () => {
            const ids = new Set<string>();
            for (const message of sent) {
                if (message.type === "series") ids.add(message.seriesId);
                if (message.type === "drop") ids.delete(message.seriesId);
            }
            return [...ids].sort();
        },
    };
}

describe("the worker painter, mounted and destroyed over and over", () => {
    it("removes its listeners, stops its worker, and drops the values of the series that left", () => {
        const from = sources();
        const chart = mount(from);
        for (let round = 0; round < ROUNDS; round++) {
            const pipe = worker();
            const stopServing = serveWorkerPainter(pipe.scope);
            const page = fakeCanvasHost({ ...STYLE });
            const surface = fakeCanvas({ pixels: true });
            const painter = createWorkerPainter({
                engine: chart.engine,
                model: from.model,
                data: from.data,
                canvas: Object.assign(fakeCanvas().canvas, {
                    transferControlToOffscreen: () => surface.canvas,
                }) as WorkerCanvas,
                host: {
                    ...page.host,
                    parseColor: (value) => parseCanvasColor(value),
                },
                worker: () => pipe.page,
            });
            pipe.flush();
            expect(painter.get("paint-stats").mode).toBe("worker");
            expect(pipe.listeners()).toBe(3);
            expect(pipe.held()).toEqual(["dots"]);
            churn(from, round, () => {
                chart.fake.frame();
                page.frame();
                pipe.flush();
            });
            // the scatter that came and became a line, then left: its values left the worker
            expect(pipe.held()).toEqual(["dots"]);
            page.changeTheme({ "--charts-color": "#00ff00" });
            painter.destroy();
            expect(pipe.listeners()).toBe(0);
            expect(pipe.terminated()).toBe(1);
            expect(page.listeners()).toBe(0);
            expect(page.pendingFrames()).toBe(0);
            // nothing more is posted: not by a change, not by the frame it had asked for
            const posted = pipe.sent.length;
            from.model.run("viewport.zoom", { axisId: "x", domain: [0, 500] });
            from.model.run("viewport.reset", {});
            page.frame();
            expect(pipe.sent).toHaveLength(posted);
            stopServing();
            expect(pipe.served()).toBe(0);
        }
        expect(from.live).toEqual({ model: 1, data: 1 });
        chart.detach();
        expect(from.live).toEqual({ model: 0, data: 0 });
    });

    it("a frame still in flight when the painter goes is answered to no one", () => {
        const from = sources();
        const chart = mount(from);
        const pipe = worker();
        serveWorkerPainter(pipe.scope);
        const surface = fakeCanvas({ pixels: true });
        const painter = createWorkerPainter({
            engine: chart.engine,
            model: from.model,
            data: from.data,
            canvas: Object.assign(fakeCanvas().canvas, {
                transferControlToOffscreen: () => surface.canvas,
            }) as WorkerCanvas,
            host: {
                ...fakeCanvasHost({ ...STYLE }).host,
                parseColor: (value) => parseCanvasColor(value),
            },
            worker: () => pipe.page,
        });
        expect(painter.get("paint-stats").pending).toBe(true);
        painter.destroy();
        // the worker answers the frame it had: nobody listens, nothing throws
        expect(() => pipe.flush()).not.toThrow();
        expect(painter.get("paint-stats").paints).toBe(0);
        chart.detach();
    });
});
