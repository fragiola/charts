// The worker painter beyond scatter (Issue #14): lines and areas drawn in the worker with the
// canvas painter's own calls, an append posted as its tail, shared columns posted without a copy,
// and the bars it leaves to another renderer, in the worker and on the main thread alike.
import { describe, expect, it } from "vitest";
import { createCanvasPainter } from "../../src/canvas/create-canvas-painter.ts";
import { parseCanvasColor } from "../../src/canvas/raster-points.ts";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { dataExtentOf } from "../../src/data/data-extent-of.ts";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import type { ChartDocument } from "../../src/model/chart-types.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";
import {
    createWorkerPainter,
    type WorkerCanvas,
} from "../../src/worker/create-worker-painter.ts";
import { serveWorkerPainter } from "../../src/worker/serve-worker-painter.ts";
import type { ToWorker, WorkerPort } from "../../src/worker/worker-protocol.ts";
import { fakeCanvas, fakeCanvasHost } from "../fixtures/fake-canvas.ts";
import { createFakeHost, fakeElement } from "../fixtures/fake-host.ts";

const STYLE = {
    "--charts-color": "#ff0000",
    "--charts-line-width": "2",
    "--charts-area-opacity": "0.5",
    "--charts-point-size": "1",
    // a rule's caps and heads (no other kind reads them)
    "--charts-cap": "4",
    "--charts-value-point-size": "1",
    "--charts-base-point-size": "3",
};

type Listener = (event: { readonly data?: unknown }) => void;

function channel() {
    const queue: { to: Set<Listener>; data: unknown }[] = [];
    const page = new Set<Listener>();
    const worker = new Set<Listener>();
    const sent: { message: ToWorker; transfer: readonly unknown[] }[] = [];
    const port = (own: Set<Listener>, other: Set<Listener>): WorkerPort => ({
        postMessage: (data, options) => {
            if (other === worker) {
                sent.push({
                    message: data as ToWorker,
                    transfer: options?.transfer ?? [],
                });
            }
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

type Series = ChartDocument["series"][number];

function chart(
    series: readonly Partial<Series>[],
    options: {
        band?: boolean;
        maxLength?: number;
        shared?: boolean;
        ranged?: boolean;
        /** every series' `fields.size` (bubbles) */
        sized?: boolean;
    } = {},
) {
    const data = createChartData(
        options.maxLength ? { maxLength: options.maxLength } : {},
    );
    const model = createChartModel(
        {
            version: 1,
            axes: [
                options.band
                    ? {
                          id: "x",
                          dimension: "x",
                          scale: "band",
                          categories: ["a", "b", "c", "d"],
                      }
                    : { id: "x", dimension: "x", scale: "linear" },
                { id: "y", dimension: "y", scale: "linear" },
            ],
            series: series.map((entry, index) => ({
                id: `s${index}`,
                kind: "line" as const,
                xAxisId: "x",
                yAxisId: "y",
                ...entry,
            })) as Series[],
        },
        { extentOf: dataExtentOf(data) },
    );
    const column = (values: number[]) => {
        if (!options.shared) return Float64Array.from(values);
        const shared = new Float64Array(
            new SharedArrayBuffer(values.length * 8),
        );
        shared.set(values);
        return shared;
    };
    series.forEach((entry, index) => {
        const n = options.band ? 4 : 40;
        data.set(
            `s${index}`,
            {
                x: column(Array.from({ length: n }, (_, i) => i)),
                y: column(
                    Array.from(
                        { length: n },
                        (_, i) => 5 + ((i * 7 + index) % 11),
                    ),
                ),
                ...(options.ranged
                    ? {
                          fields: {
                              base: column(
                                  Array.from({ length: n }, (_, i) => i % 3),
                              ),
                          },
                      }
                    : {}),
                ...(options.sized
                    ? {
                          fields: {
                              size: column(
                                  Array.from({ length: n }, (_, i) => i + 1),
                              ),
                          },
                      }
                    : {}),
            },
            { sorted: entry.kind !== "scatter" },
        );
    });
    const fake = createFakeHost();
    const engine = createChartEngine({ model, data, host: fake.host });
    engine.adapter.attach(fakeElement());
    return { data, model, engine, fake };
}

const host = () => ({
    ...fakeCanvasHost({ ...STYLE }).host,
    parseColor: (value: string) => parseCanvasColor(value),
});

function inWorker(
    series: readonly Partial<Series>[],
    options: Parameters<typeof chart>[1] & { kind?: Series["kind"][] } = {},
) {
    const built = chart(series, options);
    const pipe = channel();
    const surface = fakeCanvas({ pixels: true });
    serveWorkerPainter(pipe.worker);
    const canvas = Object.assign(fakeCanvas().canvas, {
        transferControlToOffscreen: () => surface.canvas,
    }) as WorkerCanvas;
    const painter = createWorkerPainter({
        engine: built.engine,
        model: built.model,
        data: built.data,
        canvas,
        host: host(),
        worker: () => pipe.page,
        ...(options.kind ? { kind: options.kind } : {}),
    });
    pipe.flush();
    return { ...built, pipe, surface, painter };
}

/** The drawing calls of a context, by name and arguments, as numbers rounded to the float32 they came from. */
const drawing = (surface: ReturnType<typeof fakeCanvas>) =>
    surface.calls
        .filter((call) =>
            [
                "moveTo",
                "lineTo",
                "bezierCurveTo",
                "closePath",
                "fill",
                "stroke",
                "rect",
            ].includes(call.name),
        )
        .map((call) => [call.name, call.globalAlpha, ...call.args]);

describe("the worker painter's lines and areas", () => {
    it("draws the calls the canvas painter makes, for lines, curves, gaps and stacked areas", () => {
        const series: Partial<Series>[] = [
            { kind: "area", stack: "pile" },
            { kind: "area", stack: "pile", curve: "monotone" },
            { kind: "line", curve: "step-after" },
            { kind: "line", connectGaps: true },
        ];
        const { surface, painter } = inWorker(series);
        const stats = painter.get("paint-stats");
        expect(stats.mode).toBe("worker");
        expect(stats.paints).toBe(1);
        expect(stats.pending).toBe(false);
        expect(stats.points).toBe(160);
        expect(painter.get("unsupported")).toEqual([]);

        const direct = chart(series);
        const page = fakeCanvas({ pixels: true });
        createCanvasPainter({
            engine: direct.engine,
            model: direct.model,
            canvas: page.canvas,
            host: host(),
        });
        const expected = drawing(page);
        expect(expected.length).toBeGreaterThan(100);
        expect(drawing(surface)).toEqual(expected);
    });

    it("draws rules as the canvas painter does: stems, caps and heads at both ends", () => {
        const series: Partial<Series>[] = [{ kind: "rule" }];
        const { surface, painter, pipe } = inWorker(series, { ranged: true });
        expect(painter.get("unsupported")).toEqual([]);
        const frame = pipe.sent.find((entry) => entry.message.type === "frame");
        if (frame?.message.type !== "frame") throw new Error("no frame");
        expect(frame.message.frame.paths[0]).toMatchObject({
            kind: "rule",
            orientation: "vertical",
            cap: 4,
            valuePointSize: 1,
            basePointSize: 3,
        });
        const direct = chart(series, { ranged: true });
        const page = fakeCanvas({ pixels: true });
        createCanvasPainter({
            engine: direct.engine,
            model: direct.model,
            canvas: page.canvas,
            host: host(),
        });
        const expected = drawing(page);
        // 40 stems with two caps each, then 40 heads at each end (after the plot's clip)
        expect(expected.filter(([name]) => name === "moveTo")).toHaveLength(
            40 * 3,
        );
        expect(expected.filter(([name]) => name === "rect")).toHaveLength(
            1 + 80,
        );
        expect(drawing(surface)).toEqual(expected);
    });

    it("draws a range area from its base, and lists floating bars as bars", () => {
        const area = inWorker([{ kind: "area" }], { ranged: true });
        expect(area.painter.get("unsupported")).toEqual([]);
        const frame = area.pipe.sent[1];
        if (frame?.message.type !== "frame") throw new Error("no frame");
        const [path] = frame.message.frame.paths;
        // the lower edge is points of its own, not a flat pixel
        expect(typeof path?.base).toBe("object");
        const bars = inWorker([{ kind: "bar" }], { band: true, ranged: true });
        expect(bars.painter.get("unsupported")).toEqual([
            { seriesId: "s0", reason: "bars", drawn: false },
        ]);
    });

    it("sends a line's points with the frame, transferred, and no values", () => {
        const { pipe } = inWorker([{ kind: "line" }]);
        expect(pipe.sent.map((entry) => entry.message.type)).toEqual([
            "canvas",
            "frame",
        ]);
        const frame = pipe.sent[1];
        if (frame?.message.type !== "frame") throw new Error("no frame");
        const [path] = frame.message.frame.paths;
        expect(path?.length).toBe(40);
        expect(frame.transfer).toEqual([path?.points.buffer]);
    });

    it("leaves bars to another renderer and lists them, in the worker and on the main thread", () => {
        const series: Partial<Series>[] = [{ kind: "bar" }, { kind: "bar" }];
        const worker = inWorker(series, { band: true });
        const listed = [
            { seriesId: "s0", reason: "bars", drawn: false },
            { seriesId: "s1", reason: "bars", drawn: false },
        ];
        expect(worker.painter.get("unsupported")).toEqual(listed);
        expect(worker.painter.get("unsupported")).toBe(
            worker.painter.get("unsupported"),
        );
        expect(drawing(worker.surface)).toEqual([]);
        // without a worker: the canvas painter, with the same marks
        const built = chart(series, { band: true });
        const page = fakeCanvas({ pixels: true });
        const fallback = createWorkerPainter({
            engine: built.engine,
            model: built.model,
            data: built.data,
            canvas: page.canvas as WorkerCanvas,
            host: host(),
            worker: () => undefined,
        });
        expect(fallback.get("paint-stats").mode).toBe("main-thread");
        expect(fallback.get("unsupported")).toEqual(listed);
        expect(page.named("fill")).toHaveLength(0);
        // not its kind: not its to list
        const lines = inWorker(series, { band: true, kind: ["line"] });
        expect(lines.painter.get("unsupported")).toEqual([]);
    });
});

describe("the worker painter and appended data", () => {
    const scatter: Partial<Series>[] = [{ kind: "scatter" }];
    const types = (pipe: ReturnType<typeof channel>) =>
        pipe.sent.map((entry) => entry.message.type);

    it("posts an append as its tail: the last point it had and the new ones", () => {
        const { data, pipe, fake, painter, surface } = inWorker(scatter);
        pipe.sent.length = 0;
        data.append("s0", { x: [40, 41, 42], y: [1, 2, 3] });
        fake.frame();
        pipe.flush();
        expect(types(pipe)).toEqual(["tail", "frame"]);
        const tail = pipe.sent[0]?.message;
        if (tail?.type !== "tail") throw new Error("no tail");
        expect([tail.at, tail.first]).toEqual([39, 0]);
        expect([...tail.x]).toEqual([39, 40, 41, 42]);
        expect(pipe.sent[0]?.transfer).toEqual([tail.x.buffer, tail.y.buffer]);
        const stats = painter.get("paint-stats");
        expect([stats.uploads, stats.tailUploads, stats.tailValues]).toEqual([
            1, 1, 4,
        ]);
        // the worker draws every point, the appended ones too
        expect(stats.points).toBe(43);
        expect(surface.named("putImageData").length).toBeGreaterThan(1);
        // an update of the last point is a tail of one
        pipe.sent.length = 0;
        data.update("s0", { y: 9 });
        fake.frame();
        pipe.flush();
        const update = pipe.sent[0]?.message;
        expect(update?.type === "tail" && [...update.y]).toEqual([9]);
    });

    it("follows a sliding window: the head moves, the worker keeps its room", () => {
        const { data, pipe, fake, painter } = inWorker(scatter, {
            maxLength: 40,
        });
        pipe.sent.length = 0;
        for (let step = 0; step < 100; step++) {
            data.append("s0", { x: [40 + step], y: [step % 5] });
            fake.frame();
            pipe.flush();
        }
        expect(types(pipe).filter((type) => type === "series")).toEqual([]);
        expect(painter.get("paint-stats").tailUploads).toBe(100);
        expect(painter.get("paint-stats").points).toBe(40);
        const last = pipe.sent
            .filter((entry) => entry.message.type === "tail")
            .at(-1)?.message;
        // the point it had last (slot 138 since the series was posted) and the new one
        expect(last?.type === "tail" && [last.at, last.first]).toEqual([
            138, 100,
        ]);
    });

    it("posts a series set anew whole", () => {
        const { data, pipe, fake } = inWorker(scatter);
        pipe.sent.length = 0;
        data.set("s0", { x: [1, 2], y: [3, 4] }, { sorted: false });
        fake.frame();
        pipe.flush();
        expect(types(pipe)).toEqual(["series", "frame"]);
    });

    it("posts columns on shared memory as they are: no copy, nothing transferred", () => {
        const { data, pipe, painter } = inWorker(scatter, { shared: true });
        const posted = pipe.sent[1];
        if (posted?.message.type !== "series") throw new Error("no series");
        expect(posted.message.x.buffer).toBe(data.get("s0")?.x.buffer);
        expect(posted.transfer).toEqual([]);
        expect(painter.get("paint-stats").sharedUploads).toBe(1);
        expect(painter.get("paint-stats").points).toBe(40);
    });

    it("takes a worker's own scope, a `Worker` and a message port as they are: no cast", () => {
        const ports = (
            // `self` in a worker script compiled with the DOM library is the window's type
            scope: Window & typeof globalThis,
            worker: Worker,
            port: MessagePort,
        ): WorkerPort[] => [scope, worker, port];
        expect(ports).toBeTypeOf("function");
    });

    it("leaves a sized scatter (bubbles) out and lists it; on the main thread the canvas painter draws it", () => {
        const series: Partial<Series>[] = [{ kind: "scatter" }];
        const worker = inWorker(series, { sized: true });
        expect(worker.painter.get("unsupported")).toEqual([
            { seriesId: "s0", reason: "size", drawn: false },
        ]);
        const frame = worker.pipe.sent.find(
            (entry) => entry.message.type === "frame",
        );
        if (frame?.message.type !== "frame") throw new Error("no frame");
        expect(frame.message.frame.layers).toEqual([]);
        const built = chart(series, { sized: true });
        const page = fakeCanvas({ pixels: true });
        const fallback = createWorkerPainter({
            engine: built.engine,
            model: built.model,
            data: built.data,
            canvas: page.canvas as WorkerCanvas,
            host: host(),
            worker: () => undefined,
        });
        expect(fallback.get("unsupported")).toEqual([]);
        // a square per bubble (the default shape), each its own radius; the clip rect first
        const rects = page.named("rect").slice(1);
        expect(rects).toHaveLength(40);
        const radii = built.engine.get("view").series[0]?.radii;
        expect(rects.map((call) => call.args[2])).toEqual(
            [...(radii ?? [])].map((r) => r * 2),
        );
    });
});
