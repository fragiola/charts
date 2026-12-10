// Horizontal lines and areas (Epic #62, Issue #61): a line or an area with `orientation:
// "horizontal"` runs along y and measures on x (a vertical profile, a horizontal area). Its data
// is sorted along y (`sorted: "y"`); the view samples it along y and projects it back in place;
// an area closes on points at the x axis' zero; hover and keyboard follow y; canvas and worker
// draw it along y, WebGL reports it. Never stacked, never inferred.
import { describe, expect, it } from "vitest";
import { createCanvasPainter } from "../../src/canvas/create-canvas-painter.ts";
import { parseCanvasColor } from "../../src/canvas/raster-points.ts";
import { createPathData } from "../../src/curve/create-path-data.ts";
import type { PathSink } from "../../src/curve/path-sink.ts";
import { traceArea } from "../../src/curve/trace-area.ts";
import { traceLine } from "../../src/curve/trace-line.ts";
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
import { pointValues } from "../../src/geometry/tooltip-anchor.ts";
import type {
    ChartDocument,
    SeriesDescriptor,
} from "../../src/model/chart-types.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";
import { validateChart } from "../../src/model/validate-chart.ts";
import { chartDataTable } from "../../src/table/chart-data-table.ts";
import { createWebglPainter } from "../../src/webgl/create-webgl-painter.ts";
import {
    createWorkerPainter,
    type WorkerCanvas,
} from "../../src/worker/create-worker-painter.ts";
import { serveWorkerPainter } from "../../src/worker/serve-worker-painter.ts";
import type { ToWorker, WorkerPort } from "../../src/worker/worker-protocol.ts";
import { fakeCanvas, fakeCanvasHost } from "../fixtures/fake-canvas.ts";
import { fakeGl, fakeWebglCanvas, fakeWebglHost } from "../fixtures/fake-gl.ts";
import { createFakeHost, fakeElement } from "../fixtures/fake-host.ts";

const column = (...values: number[]) => new Float64Array(values);
/** No insets: the plot is the fake element, 1000 × 400. */
const INSETS = { top: 0, bottom: 0, start: 0, end: 0 };

const DOCUMENT = (
    kind: "line" | "area",
    options: { stack?: string; curve?: "monotone" } = {},
): ChartDocument => ({
    version: 1,
    axes: [
        { id: "x", dimension: "x", scale: "linear" },
        { id: "y", dimension: "y", scale: "linear" },
    ],
    series: [
        {
            id: "p",
            kind,
            xAxisId: "x",
            yAxisId: "y",
            orientation: "horizontal",
            ...options,
        },
    ],
});

function chart(document: ChartDocument, values: Record<string, SeriesInput>) {
    const data = createChartData();
    const model = createChartModel(document, {
        extentOf: dataExtentOf(data),
        data,
    });
    for (const [id, series] of Object.entries(values)) {
        expect(data.set(id, series, { sorted: "y" }).ok).toBe(true);
    }
    const fake = createFakeHost();
    const engine = createChartEngine({ model, data, host: fake.host });
    engine.adapter.setLayout({ insets: INSETS });
    engine.adapter.attach(fakeElement());
    const series = (id = "p") => {
        const view = engine
            .get("view")
            .series.find((entry) => entry.seriesId === id);
        if (!view) throw new Error(`no series ${id}`);
        return view;
    };
    return { data, model, engine, series };
}

const pairs = (points: Float32Array, length = points.length / 2) =>
    Array.from({ length }, (_, i) => [points[i * 2], points[i * 2 + 1]]);

// a profile: x (the value) 10..40 at y (the depth) 0..40; an area's x axis reaches zero, so
// x 0..40 over 1000 px (25 px a unit) and y 0..40 over 400 px (10 px a unit, 0 at the bottom)
const PROFILE = {
    x: column(10, 30, 20, 40, 25),
    y: column(0, 10, 20, 30, 40),
};

describe("a horizontal area", () => {
    it("runs along y and closes on points at the x axis' zero", () => {
        const { engine, series } = chart(DOCUMENT("area"), { p: PROFILE });
        const view = engine.get("view");
        expect(view.axisBy.x?.domain).toEqual([0, 40]);
        expect(view.axisBy.y?.domain).toEqual([0, 40]);
        const area = series();
        expect(area.orientation).toBe("horizontal");
        expect(area.downsampled).toBe(false);
        expect(pairs(area.points)).toEqual([
            [250, 400],
            [750, 300],
            [500, 200],
            [1000, 100],
            [625, 0],
        ]);
        expect(pairs(area.base, area.baseLength)).toEqual([
            [0, 400],
            [0, 300],
            [0, 200],
            [0, 100],
            [0, 0],
        ]);
        expect(area.line).toBe("M250,400L750,300L500,200L1000,100L625,0");
        expect(area.path).toBe(
            "M250,400L750,300L500,200L1000,100L625,0L0,0L0,100L0,200L0,300L0,400Z",
        );
        // a flat base: no base line, and no points of its own
        expect(area.baseLine).toBe("");
    });

    it("breaks at a missing x, and draws no point for it", () => {
        const { data, series } = chart(DOCUMENT("area"), {
            p: { ...PROFILE, x: column(10, 30, Number.NaN, 40, 25) },
        });
        const area = series();
        expect(area.line).toBe("M250,400L750,300M1000,100L625,0");
        expect(area.path).toBe(
            "M250,400L750,300L0,300L0,400ZM1000,100L625,0L0,0L0,100Z",
        );
        expect(
            drawnPoints(area, data, 100).map((point) => point.index),
        ).toEqual([0, 1, 3, 4]);
        expect(drawnPoints(area, data, 100, "base")).toEqual([]);
    });

    it("spans its base with fields.base (a horizontal range area), not reaching zero", () => {
        const { engine, data, series } = chart(DOCUMENT("area"), {
            p: { ...PROFILE, fields: { base: column(5, 10, 10, 20, 15) } },
        });
        const x = engine.get("view").axisBy.x;
        expect(x?.domain).toEqual([5, 40]);
        const area = series();
        const scale = x?.scale;
        if (scale?.kind !== "linear") throw new Error("no linear axis");
        const at = (value: number) => Math.fround(scale.map(value));
        expect(pairs(area.base, area.baseLength)).toEqual([
            [at(5), 400],
            [at(10), 300],
            [at(10), 200],
            [at(20), 100],
            [at(15), 0],
        ]);
        expect(area.baseLine).toMatch(/^M/);
        expect(drawnPoints(area, data, 100, "base")).toHaveLength(5);
        const target = drawnPoints(area, data, 100)[1];
        if (!target) throw new Error("no point");
        expect(
            pointValues({ ...target, fields: { base: 10 } }, area),
        ).toMatchObject({
            alongAxisId: "y",
            along: 10,
            valueAxisId: "x",
            value: 30,
            fields: [{ field: "base", axisId: "x", value: 10 }],
        });
    });

    it("is refused in a stack", () => {
        expect(
            validateChart(DOCUMENT("area", { stack: "s" })).map(
                (issue) => issue.path,
            ),
        ).toEqual(["/series/0/stack"]);
        // a vertical area still piles
        const vertical = DOCUMENT("area", { stack: "s" });
        expect(
            validateChart({
                ...vertical,
                series: vertical.series.map((entry) => ({
                    ...entry,
                    orientation: "vertical" as const,
                })),
            }),
        ).toEqual([]);
    });
});

describe("a horizontal line", () => {
    it("keeps the data's own ends on x, and its curve follows y", () => {
        const { engine, series } = chart(
            DOCUMENT("line", { curve: "monotone" }),
            { p: PROFILE },
        );
        expect(engine.get("view").axisBy.x?.domain).toEqual([10, 40]);
        const line = series();
        expect(line.line).toMatch(/^M0,400C/);
        expect(line.path).toBe(line.line);
        // the monotone curve along y: the same as along x with the points swapped
        const swapped = createPathData();
        const flipped = Float32Array.from(line.points, (_, i) =>
            i % 2 === 0
                ? (line.points[i + 1] as number)
                : (line.points[i - 1] as number),
        );
        traceLine(swapped, flipped, line.length, { curve: "monotone" });
        expect(swap(line.line)).toBe(swapped.toString());
    });

    it("is sampled along y when it has more points than the plot has rows", () => {
        const n = 20_000;
        const y = new Float64Array(n).map((_, i) => i);
        const x = new Float64Array(n).map((_, i) => Math.sin(i / 7) * 10);
        const { series } = chart(DOCUMENT("line"), { p: { x, y } });
        const line = series();
        expect(line.downsampled).toBe(true);
        // at most four points per row of pixels (400)
        expect(line.length).toBeLessThanOrEqual(1600);
        expect(line.length).toBeGreaterThan(400);
        let previous = Number.POSITIVE_INFINITY;
        for (let i = 0; i < line.length; i++) {
            const px = line.points[i * 2] as number;
            const py = line.points[i * 2 + 1] as number;
            expect(px).toBeGreaterThanOrEqual(0);
            expect(px).toBeLessThanOrEqual(1000);
            // y ascends: up the screen
            expect(py).toBeLessThanOrEqual(previous);
            previous = py;
        }
        // every extreme of x is kept
        let low = Number.POSITIVE_INFINITY;
        let high = Number.NEGATIVE_INFINITY;
        for (let i = 0; i < line.length; i++) {
            low = Math.min(low, line.points[i * 2] as number);
            high = Math.max(high, line.points[i * 2] as number);
        }
        expect(low).toBeCloseTo(0, 0);
        expect(high).toBeCloseTo(1000, 0);
    });

    it("hovers the point nearest the pointer's y, and its tooltip's values are its y and x", () => {
        const { engine, series } = chart(DOCUMENT("line"), { p: PROFILE });
        // y 11 is 290 px; far from the point on x
        engine.run("hover-at", { x: 900, y: 290 });
        const target = engine.get("hover")?.target;
        expect(target).toMatchObject({ seriesId: "p", index: 1, x: 30, y: 10 });
        if (!target) throw new Error("no target");
        expect(pointValues(target, series())).toMatchObject({
            alongAxisId: "y",
            along: 10,
            valueAxisId: "x",
            value: 30,
        });
        // a missing x is passed over
        const gap = chart(DOCUMENT("line"), {
            p: { ...PROFILE, x: column(10, Number.NaN, 20, 40, 25) },
        });
        // (y 11: index 2, at y 20, is nearer than index 0, at y 0)
        gap.engine.run("hover-at", { x: 900, y: 290 });
        expect(gap.engine.get("hover")?.target?.index).toBe(2);
    });

    it("is walked by the keyboard along y, up the screen", () => {
        const { engine, model } = chart(DOCUMENT("line"), { p: PROFILE });
        model.run("focus.first", {});
        model.run("focus.in", {});
        expect(model.get("focus")).toMatchObject({ index: 0 });
        model.run("focus.next", {});
        expect(model.get("focus")).toMatchObject({ index: 1 });
        expect(
            engine.get("keymap").find((entry) => entry.key === "ArrowUp"),
        ).toMatchObject({ action: "next" });
    });

    it("is a data table column of its x, joined on its y", () => {
        const { data, model } = chart(DOCUMENT("line"), { p: PROFILE });
        const state = model.get("chart-state");
        const [only] = chartDataTable.columns(
            undefined,
            state.series as readonly SeriesDescriptor[],
            state.axes,
            data,
        );
        expect(only).toMatchObject({
            values: "x",
            alongAxisId: "y",
            valueAxisId: "x",
        });
    });

    it("stays vertical unless it says so (no inference on a band y)", () => {
        const data = createChartData();
        data.set("p", PROFILE);
        const model = createChartModel(
            {
                version: 1,
                axes: [
                    { id: "x", dimension: "x", scale: "linear" },
                    {
                        id: "y",
                        dimension: "y",
                        scale: "band",
                        categories: ["a", "b"],
                    },
                ],
                series: [{ id: "p", kind: "line", xAxisId: "x", yAxisId: "y" }],
            },
            { extentOf: dataExtentOf(data) },
        );
        const engine = createChartEngine({
            model,
            data,
            host: createFakeHost().host,
        });
        engine.adapter.attach(fakeElement());
        expect(engine.get("view").series[0]?.orientation).toBe("vertical");
    });
});

/** A path's `d` with every pair of numbers swapped. */
function swap(d: string): string {
    return d.replace(/(-?[\d.]+),(-?[\d.]+)/g, "$2,$1");
}

describe("sorted along y", () => {
    it("refuses a y that is not ascending or missing, on set, append and update", () => {
        const data = createChartData();
        const refused = data.set(
            "p",
            { x: column(1, 2, 3), y: column(0, 2, 1) },
            { sorted: "y" },
        );
        expect(refused).toMatchObject({
            ok: false,
            error: { code: "invalid_payload", path: "/y/2" },
        });
        expect(
            data.set(
                "p",
                { x: column(1, 2), y: column(0, Number.NaN) },
                { sorted: "y" },
            ).ok,
        ).toBe(false);
        // x in any order, a missing x a gap
        expect(
            data.set(
                "p",
                { x: column(3, Number.NaN, 1), y: column(0, 1, 2) },
                { sorted: "y" },
            ).ok,
        ).toBe(true);
        const stored = data.get("p");
        expect(stored?.sorted).toBe(false);
        expect(stored?.sortedY).toBe(true);
        expect(stored?.extent).toEqual({ x: [1, 3], y: [0, 2] });
        expect(data.append("p", { x: column(5), y: column(1) })).toMatchObject({
            ok: false,
            error: { code: "refused", path: "/y/0" },
        });
        expect(data.append("p", { x: column(0), y: column(3) }).ok).toBe(true);
        expect(data.update("p", { y: 1 })).toMatchObject({
            ok: false,
            error: { code: "refused", path: "/y" },
        });
        expect(data.update("p", { y: null }).ok).toBe(false);
        expect(data.update("p", { x: 9, y: 4 }).ok).toBe(true);
        // (the update replaced the appended point)
        expect(data.get("p")?.extent).toEqual({ x: [1, 9], y: [0, 4] });
    });
});

describe("a horizontal series from rows", () => {
    const table = createDataTable([
        { depth: 0, temperature: 20, low: 18 },
        { depth: 10, temperature: 16, low: 14 },
        { depth: 20, temperature: 9, low: 8 },
    ]);

    it("is horizontal only when the spec says so, its rows sorted along y", () => {
        const spec = {
            series: [
                {
                    kind: "area",
                    x: "temperature",
                    y: "depth",
                    orientation: "horizontal",
                },
            ],
        } as const;
        const document = inferChart(spec, table);
        expect(document.series[0]).toMatchObject({
            id: "temperature",
            kind: "area",
            orientation: "horizontal",
        });
        // its value axis, x, reaches zero; y keeps the data's ends
        const extents = Object.fromEntries(
            document.axes.map((axis) => [axis.id, axis.extent]),
        );
        expect(extents.x?.[0]).toBe(0);
        expect(extents.y).toEqual([0, 20]);
        const data = createChartData();
        expect(fillChartData(data, spec, table).ok).toBe(true);
        expect(data.get("temperature")?.sortedY).toBe(true);
        // without it: a vertical area
        expect(
            inferChart(
                { series: [{ kind: "area", x: "depth", y: "temperature" }] },
                table,
            ).series[0]?.orientation,
        ).toBeUndefined();
    });

    it("refuses rows out of y order, a category x and a stack", () => {
        const shuffled = createDataTable([
            { depth: 10, temperature: 16, place: "a" },
            { depth: 0, temperature: 20, place: "b" },
        ]);
        const shuffledSorted = createDataTable([
            { depth: 0, place: "b" },
            { depth: 10, place: "a" },
        ]);
        const paths = (
            entry: Record<string, unknown>,
            rows = shuffled,
        ): string[] =>
            validateChartSpec(
                {
                    series: [
                        {
                            kind: "line",
                            orientation: "horizontal",
                            ...entry,
                        } as never,
                    ],
                },
                rows,
            ).map((issue) => issue.path);
        expect(paths({ x: "temperature", y: "depth" })).toEqual([
            "/series/0/y",
        ]);
        expect(paths({ x: "place", y: "depth" }, shuffledSorted)).toEqual([
            "/series/0/x",
        ]);
        expect(
            paths({ x: "temperature", y: "depth", stack: true }, table),
        ).toEqual(["/series/0/stack"]);
    });
});

describe("the painters", () => {
    const STYLE = {
        "--charts-series-p-color": "#ff0000",
        "--charts-line-width": "2",
    };

    it("canvas: traces the area along y, closed on its points at zero", () => {
        const { engine, model } = chart(DOCUMENT("area"), { p: PROFILE });
        const canvas = fakeCanvas();
        createCanvasPainter({
            engine,
            model,
            canvas: canvas.canvas,
            host: fakeCanvasHost(STYLE).host,
        });
        const moves = canvas.named("moveTo").map((call) => call.args);
        const lines = canvas.named("lineTo").map((call) => call.args);
        // the fill, then the stroke: both from the first point
        expect(moves).toEqual([
            [250, 400],
            [250, 400],
        ]);
        expect(lines.slice(0, 9)).toEqual([
            [750, 300],
            [500, 200],
            [1000, 100],
            [625, 0],
            [0, 0],
            [0, 100],
            [0, 200],
            [0, 300],
            [0, 400],
        ]);
        // a downsampled one is stroked, never filled as a column envelope
        const n = 20_000;
        const long = chart(DOCUMENT("line"), {
            p: {
                x: new Float64Array(n).map((_, i) => Math.sin(i)),
                y: new Float64Array(n).map((_, i) => i),
            },
        });
        const dense = fakeCanvas();
        createCanvasPainter({
            engine: long.engine,
            model: long.model,
            canvas: dense.canvas,
            host: fakeCanvasHost(STYLE).host,
        });
        expect(dense.named("stroke")).toHaveLength(1);
        expect(dense.named("fill")).toHaveLength(0);
    });

    it("worker: sends the area along y with its base points, and paints what the canvas paints", () => {
        const document = DOCUMENT("area", { curve: "monotone" });
        const { engine, model, data } = chart(document, { p: PROFILE });
        const pipe = channel();
        const surface = fakeCanvas({ pixels: true });
        serveWorkerPainter(pipe.worker);
        const page = Object.assign(fakeCanvas().canvas, {
            transferControlToOffscreen: () => surface.canvas,
        }) as WorkerCanvas;
        const painter = createWorkerPainter({
            engine,
            model,
            data,
            canvas: page,
            host: {
                ...fakeCanvasHost(STYLE).host,
                parseColor: (value) => parseCanvasColor(value),
            },
            worker: () => pipe.page,
        });
        pipe.flush();
        const frame = pipe.sent
            .filter((message) => message.type === "frame")
            .at(-1);
        if (frame?.type !== "frame") throw new Error("no frame");
        const [path] = frame.frame.paths;
        expect(path).toMatchObject({ kind: "area", orientation: "horizontal" });
        expect(typeof path?.base === "number").toBe(false);
        expect(painter.get("unsupported")).toEqual([]);
        const direct = chart(document, { p: PROFILE });
        const onPage = fakeCanvas({ pixels: true });
        createCanvasPainter({
            engine: direct.engine,
            model: direct.model,
            canvas: onPage.canvas,
            host: fakeCanvasHost(STYLE).host,
        });
        const drawing = (calls: typeof surface.calls) =>
            calls
                .filter((call) =>
                    [
                        "moveTo",
                        "lineTo",
                        "bezierCurveTo",
                        "fill",
                        "stroke",
                    ].includes(call.name),
                )
                .map((call) => [call.name, ...call.args]);
        const expected = drawing(onPage.calls);
        expect(expected.some(([name]) => name === "bezierCurveTo")).toBe(true);
        expect(drawing(surface.calls)).toEqual(expected);
    });

    it("WebGL: reports it by its orientation and draws nothing of it", () => {
        const { engine, model } = chart(DOCUMENT("area"), { p: PROFILE });
        const gl = fakeGl();
        const host = fakeWebglHost(STYLE, gl.gl);
        const painter = createWebglPainter({
            engine,
            model,
            canvas: fakeWebglCanvas(),
            host: host.host,
        });
        expect(painter.get("unsupported")).toEqual([
            { seriesId: "p", reason: "orientation", drawn: false },
        ]);
        expect(gl.named("drawArraysInstanced")).toHaveLength(0);
        expect(gl.named("drawArrays")).toHaveLength(0);
    });
});

type Listener = (event: { readonly data?: unknown }) => void;

/** Two ports whose messages wait in a queue until `flush`. */
function channel() {
    const queue: { to: Set<Listener>; data: unknown }[] = [];
    const page = new Set<Listener>();
    const worker = new Set<Listener>();
    const sent: ToWorker[] = [];
    const port = (own: Set<Listener>, other: Set<Listener>): WorkerPort => ({
        postMessage: (data) => {
            if (other === worker) sent.push(data as ToWorker);
            queue.push({ to: other, data });
        },
        addEventListener: (type, listener) => {
            if (type === "message") own.add(listener);
        },
        removeEventListener: (type, listener) => {
            if (type === "message") own.delete(listener);
        },
    });
    return {
        page: port(page, worker),
        worker: port(worker, page),
        sent,
        flush() {
            while (queue.length > 0) {
                const next = queue.shift();
                for (const listener of [...(next?.to ?? [])])
                    listener({ data: next?.data });
            }
        },
    };
}

describe("traceArea along y", () => {
    it("closes on a flat base as a pixel x, its steps following y", () => {
        const calls: string[] = [];
        const sink: PathSink = {
            moveTo: (x, y) => calls.push(`M${x},${y}`),
            lineTo: (x, y) => calls.push(`L${x},${y}`),
            bezierCurveTo: () => calls.push("C"),
            closePath: () => calls.push("Z"),
        };
        traceArea(sink, Float32Array.of(10, 100, 30, 50), 2, 0, {
            curve: "step-after",
            along: "y",
        });
        // from (10, 100): up to y 50 at x 10, then across to x 30, back to the base x 0
        expect(calls).toEqual([
            "M0,100",
            "L10,100",
            "L10,50",
            "L30,50",
            "L0,50",
            "Z",
        ]);
    });
});
