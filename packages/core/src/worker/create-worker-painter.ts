// The worker painter: the canvas renderer's scatter points, lines and areas painted off the main
// thread. The page hands its canvas to a worker (`transferControlToOffscreen`), posts each scatter
// series' values once (an append: its tail; columns on a `SharedArrayBuffer`: as they are, with no
// copy) and then, per view change, one small frame message (the axes' lines, each series' look,
// and the view's own points of each line and area, transferred); the worker projects, rasters,
// strokes and puts the pixels (`serve-worker-painter.ts`). It has no bars: a bar series is listed
// in `get("unsupported")` and left to another renderer. One frame is in flight
// at a time and a newer view replaces a waiting one, so a slow paint drops stale frames instead of
// queueing them. Hover, selection and focus stay DOM marks over it (decision 19). Where the page has
// no `OffscreenCanvas` or the app gives no worker, it falls back to the canvas painter on the main
// thread, with the same look.
import { type AxisLine, pointAxisLine } from "../canvas/axis-line.ts";
import type { CanvasHost, OffPageCanvas } from "../canvas/canvas-host.ts";
import {
    createCanvasPainter,
    type PainterCanvas,
} from "../canvas/create-canvas-painter.ts";
import type { Rgba } from "../canvas/raster-points.ts";
import {
    type ChartTokens,
    INHERITED_COLOR,
    readChartTokens,
} from "../canvas/read-chart-tokens.ts";
import type { CommandResult } from "../commands/command-types.ts";
import type { ChartData, StoredSeries } from "../data/create-chart-data.ts";
import type { ChartEngine } from "../engine/chart-engine.ts";
import type { ChartView, SeriesView } from "../engine/engine-types.ts";
import { backingStore, type DeviceSize } from "../geometry/backing-store.ts";
import type { SeriesKind } from "../model/chart-types.ts";
import type { ChartModel } from "../model/create-chart-model.ts";
import { type WorkerPainterHost, workerHostOf } from "./worker-host.ts";
import type {
    ToWorker,
    WorkerFrame,
    WorkerLayer,
    WorkerPainted,
    WorkerPath,
    WorkerPort,
    WorkerSnapshot,
} from "./worker-protocol.ts";

/** The canvas the worker painter takes over (an `HTMLCanvasElement`, or a stand-in in tests). */
export type WorkerCanvas = PainterCanvas & {
    transferControlToOffscreen?(): OffPageCanvas;
};

export interface WorkerPainterOptions {
    readonly engine: ChartEngine;
    readonly model: ChartModel;
    /**
     * the chart's data store: each scatter series' values are posted from it once, then the tail
     * of each append
     */
    readonly data: ChartData;
    readonly canvas: WorkerCanvas;
    /**
     * Starts the worker (the app's script calling `serveWorkerPainter(self)`); undefined: no
     * worker, the canvas painter paints on the main thread
     */
    readonly worker: () => WorkerPort | undefined;
    /** default: the canvas' window */
    readonly host?: WorkerPainterHost;
    /** aggregate dense opaque squares per device pixel (the same picture); default true */
    readonly levelOfDetail?: boolean;
    /** only the series of these kinds; default every kind (a bar series is never drawn: listed) */
    readonly kind?: SeriesKind | readonly SeriesKind[];
}

/**
 * A series of the painter's kinds it does not draw: left out for another renderer of the chart
 * (SVG or the canvas painter draw every one), never drawn wrong.
 *
 * - `"bars"`: a bar series (the worker painter has no bars).
 * - `"size"`: a sized scatter (bubbles, `fields.size`): the worker draws points of one size.
 * - `"color"`: a series whose colour is not one the page parses (an invalid value, a gradient's
 *   name): never drawn in a colour it was not given. A `light-dark()` colour is resolved by the
 *   canvas' colour scheme first, and is not listed. (Painting on the main thread, the canvas
 *   painter draws such a series in the canvas element's own colour, and lists nothing.)
 */
export interface WorkerUnsupported {
    readonly seriesId: string;
    readonly reason: "bars" | "color" | "size";
    readonly drawn: boolean;
}

/** What the last paints cost (a report for the perf harness, never a gate). */
export interface WorkerPaintStats {
    /** "worker", or "main-thread" when it fell back to the canvas painter */
    readonly mode: "worker" | "main-thread";
    /** the last paint's time in the worker (or on the main thread), ms */
    readonly paintMs: number;
    readonly paints: number;
    /** frames replaced by a newer one before the worker took them */
    readonly skipped: number;
    /** the main thread's time to build and post the last frame, ms */
    readonly postMs: number;
    /** series values posted, and the last post's time, ms */
    readonly uploads: number;
    readonly uploadMs: number;
    /** appends posted as their tail alone, and the values they carried in all */
    readonly tailUploads: number;
    readonly tailValues: number;
    /** series posted as they are, on shared memory (no copy) */
    readonly sharedUploads: number;
    /** a frame is with the worker, or waits for it: the canvas is not the current view yet */
    readonly pending: boolean;
    readonly densityCells: number;
    /** points the worker's last paint drew */
    readonly points: number;
    readonly tokenReads: number;
    /** why the worker stopped painting (its script failed, or a paint threw); unset while it paints */
    readonly error?: string;
}

export interface WorkerPainterGetMap {
    tokens: ChartTokens;
    "paint-stats": WorkerPaintStats;
    /**
     * the series of the painter's kinds it does not draw, as the view is now (empty: it draws
     * every one); the same array while nothing about them changes
     */
    unsupported: readonly WorkerUnsupported[];
}

export interface WorkerPainterActionMap {
    repaint: undefined;
    "refresh-tokens": undefined;
}

export type WorkerPainterAction = keyof WorkerPainterActionMap;

export interface WorkerPainter {
    get<K extends keyof WorkerPainterGetMap>(key: K): WorkerPainterGetMap[K];
    run(action: WorkerPainterAction): CommandResult<null>;
    /**
     * The canvas' picture as it is now, a change not drawn yet drawn first (for
     * `@fragiola/charts/export`); rejects when the host has no `createImageBitmap`.
     */
    snapshot(): Promise<ImageBitmap>;
    /** stops listening and terminates the worker it started */
    destroy(): void;
}

const sameKey = (a: readonly unknown[], b: readonly unknown[]) =>
    a.length === b.length &&
    a.every((value, index) => Object.is(value, b[index]));

const unknownAction = (action: string): CommandResult<null> => ({
    ok: false,
    error: {
        code: "unknown_command",
        message: `No painter action "${action}"`,
    },
});

/** The kinds the worker draws. */
const DRAWN: readonly SeriesKind[] = ["scatter", "line", "area", "rule"];

const kindsOf = (options: WorkerPainterOptions): readonly SeriesKind[] =>
    options.kind === undefined
        ? ["scatter", "line", "area", "bar", "rule"]
        : typeof options.kind === "string"
          ? [options.kind]
          : options.kind;

/**
 * Reads the series of the painter's kinds it does not draw: the bar series, and those whose colour
 * it cannot parse. The same array while they are the same.
 */
function unsupportedReader(
    engine: ChartEngine,
    kinds: readonly SeriesKind[],
    colorMissing: (seriesId: string) => boolean,
    /** sized scatters are left out (the worker's; the canvas painter draws them) */
    sizes: boolean,
): () => readonly WorkerUnsupported[] {
    let known: readonly WorkerUnsupported[] = Object.freeze([]);
    return () => {
        const next: WorkerUnsupported[] = [];
        for (const { kind, seriesId, sizeRange } of engine.get("view").series) {
            if (!kinds.includes(kind)) continue;
            if (kind === "bar") {
                next.push({ seriesId, reason: "bars", drawn: false });
            } else if (sizes && sizeRange) {
                next.push({ seriesId, reason: "size", drawn: false });
            } else if (colorMissing(seriesId)) {
                next.push({ seriesId, reason: "color", drawn: false });
            }
        }
        if (
            next.length !== known.length ||
            next.some(
                (entry, index) =>
                    known[index]?.seriesId !== entry.seriesId ||
                    known[index]?.reason !== entry.reason,
            )
        ) {
            known = Object.freeze(next.map((entry) => Object.freeze(entry)));
        }
        return known;
    };
}

/** Whether a column's memory is shared: a worker reads it as it is. */
const isShared = (column: Float64Array) =>
    typeof SharedArrayBuffer !== "undefined" &&
    column.buffer instanceof SharedArrayBuffer;

/** The canvas painter on the main thread, behind the worker painter's interface. */
function mainThreadPainter(
    options: WorkerPainterOptions,
    host: CanvasHost,
): WorkerPainter {
    const kinds = kindsOf(options);
    // (the canvas painter draws every series of its kinds: one whose colour it cannot parse in
    // the canvas element's own colour)
    const readUnsupported = unsupportedReader(
        options.engine,
        kinds,
        () => false,
        false,
    );
    const painter = createCanvasPainter({
        engine: options.engine,
        model: options.model,
        canvas: options.canvas,
        host,
        // the same marks as in the worker: no bars
        kind: kinds.filter((kind) => DRAWN.includes(kind)),
        levelOfDetail: options.levelOfDetail,
    });
    return {
        get: ((key: keyof WorkerPainterGetMap) => {
            if (key === "tokens") return painter.get("tokens");
            if (key === "unsupported") return readUnsupported();
            if (key !== "paint-stats") return undefined;
            const stats = painter.get("paint-stats");
            return {
                mode: "main-thread",
                paintMs: stats.paintMs,
                paints: stats.paints,
                skipped: 0,
                postMs: 0,
                uploads: 0,
                uploadMs: 0,
                tailUploads: 0,
                tailValues: 0,
                sharedUploads: 0,
                pending: stats.pending,
                densityCells: stats.densityCells,
                points: stats.rasterPoints,
                tokenReads: stats.tokenReads,
            } satisfies WorkerPaintStats;
        }) as WorkerPainter["get"],
        run: (action) =>
            action === "repaint" || action === "refresh-tokens"
                ? painter.run(action)
                : unknownAction(action),
        snapshot: painter.snapshot,
        destroy: painter.destroy,
    };
}

/** What the worker has of a series: slot 0 is its point `base`, and it has points up to `end`. */
interface Posted {
    stored: StoredSeries;
    readonly lineage: object;
    readonly base: number;
    end: number;
    readonly shared: boolean;
}

/** Creates the worker painter of one canvas: its scatter, line and area series, painted in a worker. */
export function createWorkerPainter(
    options: WorkerPainterOptions,
): WorkerPainter {
    const { engine, model, data, canvas } = options;
    const host = options.host ?? workerHostOf(canvas);
    const transfer = canvas.transferControlToOffscreen;
    const port = typeof transfer === "function" ? options.worker() : undefined;
    if (!port || typeof transfer !== "function") {
        return mainThreadPainter(options, host);
    }
    let offscreen: ReturnType<typeof transfer>;
    try {
        offscreen = transfer.call(canvas);
    } catch {
        // the canvas already has a context, or was transferred: stop the worker, paint here
        port.terminate?.();
        return mainThreadPainter(options, host);
    }
    const levelOfDetail = options.levelOfDetail ?? true;
    const kinds = kindsOf(options);
    const readUnsupported = unsupportedReader(
        engine,
        kinds,
        (seriesId) => !colorOf(currentTokens(), seriesId),
        true,
    );
    /** the canvas' size in device pixels, as the browser laid it out (where it tells) */
    let device: DeviceSize | undefined;
    const post = (message: ToWorker, transferList?: Transferable[]) =>
        port.postMessage(
            message,
            transferList ? { transfer: transferList } : undefined,
        );
    post({ type: "canvas", canvas: offscreen }, [
        offscreen as unknown as Transferable,
    ]);

    const posted = new Map<string, Posted>();
    let tokens: ChartTokens | undefined;
    let tokenIds = "";
    const colors = new Map<string, Rgba | null>();
    let painted: readonly unknown[] = [];
    let force = 0;
    let nextId = 0;
    let inFlight = false;
    let broken = false;
    // a destroyed painter's port is closed: a snapshot asked after it is refused at once
    let destroyed = false;
    let waiting: WorkerFrame | undefined;
    // the snapshots asked and not answered yet, and those to post after the waiting frame
    const snapshots = new Map<
        number,
        {
            readonly resolve: (bitmap: ImageBitmap) => void;
            readonly reject: (error: Error) => void;
        }
    >();
    let snapshotsAfter: number[] = [];
    let nextSnapshot = 0;
    let stats: WorkerPaintStats = {
        mode: "worker",
        paintMs: 0,
        paints: 0,
        skipped: 0,
        postMs: 0,
        uploads: 0,
        uploadMs: 0,
        tailUploads: 0,
        tailValues: 0,
        sharedUploads: 0,
        pending: false,
        densityCells: 0,
        points: 0,
        tokenReads: 0,
    };

    const readTokens = (seriesIds: readonly string[]) => {
        tokens = readChartTokens(
            host.readStyle(canvas),
            seriesIds,
            host.colorScheme?.(canvas),
        );
        tokenIds = seriesIds.join("\u0000");
        colors.clear();
        stats = { ...stats, tokenReads: stats.tokenReads + 1 };
        return tokens;
    };

    const currentTokens = () => {
        const ids = model.get("chart-state").series.map((entry) => entry.id);
        return tokens && tokenIds === ids.join("\u0000")
            ? tokens
            : readTokens(ids);
    };

    const colorOf = (current: ChartTokens, seriesId: string) => {
        let color = colors.get(seriesId);
        if (color === undefined) {
            color =
                host.parseColor(
                    current.series[seriesId]?.color ?? INHERITED_COLOR,
                ) ?? null;
            colors.set(seriesId, color);
        }
        return color ?? undefined;
    };

    /**
     * Posts a series' values when the worker does not have them yet (or has older ones): columns
     * on shared memory as they are, an append as its tail, anything else as a copy the worker
     * takes over (the page keeps its own values for hit-testing and the keyboard).
     */
    const sendValues = (seriesId: string): boolean => {
        const stored = data.get(seriesId);
        if (!stored) return false;
        const known = posted.get(seriesId);
        if (known?.stored === stored) return true;
        const started = host.now();
        const end = stored.first + stored.length;
        const record = (shared: boolean) => {
            posted.set(seriesId, {
                stored,
                lineage: stored.lineage,
                base: stored.first,
                end,
                shared,
            });
            stats = {
                ...stats,
                uploads: stats.uploads + 1,
                sharedUploads: stats.sharedUploads + (shared ? 1 : 0),
                uploadMs: host.now() - started,
            };
            return true;
        };
        if (isShared(stored.x) && isShared(stored.y)) {
            try {
                post({
                    type: "series",
                    seriesId,
                    x: stored.x.subarray(0, stored.length),
                    y: stored.y.subarray(0, stored.length),
                    length: stored.length,
                });
                return record(true);
            } catch {
                // a page that may not share memory with its worker: copied, below
            }
        }
        if (
            known &&
            !known.shared &&
            known.lineage === stored.lineage &&
            stored.first >= known.base &&
            end >= known.end
        ) {
            // from the last point the worker has: an update rewrites that one in place
            const from = Math.max(stored.first, known.end - 1);
            const x = stored.x.slice(from - stored.first, stored.length);
            const y = stored.y.slice(from - stored.first, stored.length);
            post(
                {
                    type: "tail",
                    seriesId,
                    at: from - known.base,
                    first: stored.first - known.base,
                    x,
                    y,
                },
                [x.buffer, y.buffer],
            );
            known.stored = stored;
            known.end = end;
            stats = {
                ...stats,
                tailUploads: stats.tailUploads + 1,
                tailValues: stats.tailValues + x.length,
                uploadMs: host.now() - started,
            };
            return true;
        }
        const x = stored.x.slice(0, stored.length);
        const y = stored.y.slice(0, stored.length);
        post({ type: "series", seriesId, x, y, length: stored.length }, [
            x.buffer,
            y.buffer,
        ]);
        return record(false);
    };

    const send = (frame: WorkerFrame) => {
        if (broken) return;
        if (inFlight) {
            if (waiting) stats = { ...stats, skipped: stats.skipped + 1 };
            waiting = frame;
            return;
        }
        inFlight = true;
        stats = { ...stats, pending: true };
        // a line's points go with the frame: the page has no use for its copies
        post(
            { type: "frame", frame },
            frame.paths.flatMap((path) => [
                path.points.buffer as ArrayBuffer,
                ...(typeof path.base === "number"
                    ? []
                    : [path.base.points.buffer as ArrayBuffer]),
            ]),
        );
    };

    const postSnapshots = () => {
        for (const id of snapshotsAfter) post({ type: "snapshot", id });
        snapshotsAfter = [];
    };
    const failSnapshots = (error: string) => {
        for (const asked of snapshots.values()) asked.reject(new Error(error));
        snapshots.clear();
        snapshotsAfter = [];
    };

    const onMessage = (event: { readonly data?: unknown }) => {
        const message = event.data as WorkerPainted | WorkerSnapshot;
        if (message?.type === "snapshot") {
            const asked = snapshots.get(message.id);
            snapshots.delete(message.id);
            if (message.bitmap) asked?.resolve(message.bitmap);
            else asked?.reject(new Error(message.error ?? "no snapshot"));
            return;
        }
        if (message?.type !== "painted") return;
        if (message.error !== undefined) {
            stop(message.error);
            return;
        }
        stats = {
            ...stats,
            paintMs: message.paintMs,
            paints: stats.paints + 1,
            densityCells: message.densityCells,
            points: message.points,
            pending: waiting !== undefined,
        };
        inFlight = false;
        const next = waiting;
        waiting = undefined;
        if (next) send(next);
        postSnapshots();
    };
    /** The worker cannot paint: no more frames are sent (the canvas is the worker's, so no fallback). */
    const stop = (error: string) => {
        broken = true;
        inFlight = false;
        waiting = undefined;
        stats = { ...stats, error, pending: false };
        failSnapshots(error);
    };
    const onError = (event: { readonly data?: unknown }) =>
        stop(
            (event as { message?: string }).message ||
                "the worker failed (its script, or a message it could not read)",
        );
    port.addEventListener("message", onMessage);
    port.addEventListener("error", onError);
    port.addEventListener("messageerror", onError);

    /** The y of zero on a series' value axis, clamped to its domain (an area's flat base). */
    const baselineOf = (view: ChartView, entry: SeriesView): number => {
        const axis = view.axisBy[entry.yAxisId];
        if (!axis || axis.scale.kind === "band") {
            return view.plot.y + view.plot.height;
        }
        const [d0, d1] = axis.domain;
        return axis.scale.map(
            Math.min(Math.max(0, Math.min(d0, d1)), Math.max(d0, d1)),
        );
    };

    /** Builds and posts a frame when anything drawn changed since the last one. */
    const paintIfChanged = () => {
        // a worker that cannot paint is sent nothing more: no frame, no values, no drop
        if (broken) return;
        const view = engine.get("view");
        // a sized scatter is left out: the worker's points are of one size (`unsupported`)
        const series = view.series.filter(
            (entry) =>
                kinds.includes(entry.kind) &&
                DRAWN.includes(entry.kind) &&
                !entry.sizeRange,
        );
        const described = model.get("chart-state").series;
        // The worker keeps the values of the chart's scatter series only (a hidden one too: it
        // is drawn again without a copy). A series that left the chart, lost its data or became
        // a line takes them with it, whether or not a frame follows.
        for (const seriesId of [...posted.keys()]) {
            const kept =
                data.get(seriesId) !== undefined &&
                described.some(
                    (entry) =>
                        entry.id === seriesId && entry.kind === "scatter",
                );
            if (kept) continue;
            posted.delete(seriesId);
            post({ type: "drop", seriesId });
        }
        const current = currentTokens();
        const selection = model.get("selection");
        const selected = new Set(selection.map((point) => point.seriesId));
        const pixelRatio = host.pixelRatio();
        const store = backingStore(view.width, view.height, pixelRatio, device);
        const key = [
            ...series.flatMap((entry): unknown[] =>
                entry.kind === "scatter"
                    ? [
                          entry.seriesId,
                          view.axisBy[entry.xAxisId],
                          view.axisBy[entry.yAxisId],
                          data.get(entry.seriesId),
                      ]
                    : // a line's or an area's view is new when its points are
                      [entry],
            ),
            view.plot,
            view.width,
            view.height,
            pixelRatio,
            store.width,
            store.height,
            current,
            [...selected].join("\u0000"),
            selection.length > 0,
            force,
        ];
        if (sameKey(key, painted)) return;
        painted = key;
        const started = host.now();
        const layers: WorkerLayer[] = [];
        const paths: WorkerPath[] = [];
        for (const entry of series) {
            const own = current.series[entry.seriesId];
            const color = colorOf(current, entry.seriesId);
            if (!own || !color) continue;
            const opacity =
                selection.length > 0 && !selected.has(entry.seriesId)
                    ? current.unselectedOpacity
                    : 1;
            if (entry.kind !== "scatter") {
                if (entry.length === 0) continue;
                paths.push({
                    seriesId: entry.seriesId,
                    kind:
                        entry.kind === "area" || entry.kind === "rule"
                            ? entry.kind
                            : "line",
                    // copies of the view's points (a few per pixel column): the worker's now
                    points: entry.points.slice(0, entry.length * 2),
                    length: entry.length,
                    base:
                        entry.baseLength > 0
                            ? {
                                  points: entry.base.slice(
                                      0,
                                      entry.baseLength * 2,
                                  ),
                                  length: entry.baseLength,
                              }
                            : baselineOf(view, entry),
                    curve: entry.curve,
                    downsampled: entry.downsampled,
                    connectGaps: entry.connectGaps,
                    color,
                    opacity,
                    lineWidth: own.lineWidth,
                    dash: own.dash,
                    areaOpacity: own.areaOpacity,
                    // (a horizontal line or area runs along y)
                    ...(entry.kind !== "rule" &&
                    entry.orientation === "horizontal"
                        ? { orientation: entry.orientation }
                        : {}),
                    ...(entry.kind === "rule"
                        ? {
                              orientation: entry.orientation,
                              cap: own.cap,
                              valuePointSize: own.valuePointSize,
                              basePointSize: own.basePointSize,
                              pointShape: own.pointShape,
                          }
                        : {}),
                });
                continue;
            }
            const x = view.axisBy[entry.xAxisId];
            const y = view.axisBy[entry.yAxisId];
            const xLine: AxisLine | undefined = x && pointAxisLine(x);
            const yLine: AxisLine | undefined = y && pointAxisLine(y);
            if (!xLine || !yLine) continue;
            if (!sendValues(entry.seriesId)) continue;
            layers.push({
                seriesId: entry.seriesId,
                x: xLine,
                y: yLine,
                color,
                opacity,
                size: own.pointSize,
                shape: own.pointShape,
            });
        }
        nextId += 1;
        send({
            id: nextId,
            width: store.width,
            height: store.height,
            scaleX: store.scaleX,
            scaleY: store.scaleY,
            plot: view.plot,
            levelOfDetail,
            layers,
            paths,
        });
        stats = { ...stats, postMs: host.now() - started };
    };

    const stopEngine = engine.subscribe((change) => {
        if (change === "view") paintIfChanged();
    });
    let frame: number | undefined;
    const schedule = () => {
        frame ??= host.requestFrame(() => {
            frame = undefined;
            paintIfChanged();
        });
    };
    const stopRatio = host.observePixelRatio(schedule);
    // the canvas' own device size (a fractional ratio): what the worker sizes its store to
    const stopDevice = host.observeDeviceSize?.(canvas, (width, height) => {
        if (device?.width === width && device.height === height) return;
        device = { width, height };
        paintIfChanged();
    });
    const stopTheme = host.observeTheme(() => {
        tokens = undefined;
        schedule();
    });
    paintIfChanged();

    return {
        get: ((key: keyof WorkerPainterGetMap) => {
            switch (key) {
                case "unsupported":
                    return readUnsupported();
                case "tokens":
                    return currentTokens();
                case "paint-stats":
                    return stats;
                default:
                    return undefined;
            }
        }) as WorkerPainter["get"],
        run: (action) => {
            switch (action) {
                case "refresh-tokens":
                    tokens = undefined;
                    force += 1;
                    paintIfChanged();
                    return { ok: true, value: null };
                case "repaint":
                    force += 1;
                    paintIfChanged();
                    return { ok: true, value: null };
                default:
                    return unknownAction(action as string);
            }
        },
        // asked after the frames sent before it (a frame waiting its turn goes first), and
        // answered by the worker from its canvas
        snapshot: () => {
            if (destroyed) {
                return Promise.reject(new Error("the painter was destroyed"));
            }
            if (broken) {
                return Promise.reject(
                    new Error(stats.error ?? "the worker stopped painting"),
                );
            }
            paintIfChanged();
            const id = nextSnapshot++;
            const answer = new Promise<ImageBitmap>((resolve, reject) => {
                snapshots.set(id, { resolve, reject });
            });
            snapshotsAfter.push(id);
            if (!waiting) postSnapshots();
            return answer;
        },
        destroy: () => {
            destroyed = true;
            failSnapshots("the painter was destroyed");
            stopEngine();
            stopRatio();
            stopDevice?.();
            stopTheme();
            port.removeEventListener("message", onMessage);
            port.removeEventListener("error", onError);
            port.removeEventListener("messageerror", onError);
            port.terminate?.();
            if (frame !== undefined) host.cancelFrame(frame);
            frame = undefined;
        },
    };
}
