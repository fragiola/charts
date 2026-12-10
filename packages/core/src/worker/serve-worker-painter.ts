// The worker side of the worker painter: it keeps each scatter series' values, and for each frame
// message projects the points through the frame's axis lines, writes them into one pixel buffer of
// the plot (`rasterScatterLayers`, the canvas painter's own raster) and puts it on its
// `OffscreenCanvas`; then it draws the frame's lines and areas over them with the canvas
// painter's own `paintMark`, so both paint the same pixels. Its scope is injected (the app's worker script passes `self`), never reached
// as a global (AGENTS.md rule 2).
import type {
    CanvasDrawingContext,
    OffPageCanvas,
} from "../canvas/canvas-host.ts";
import { paintMark } from "../canvas/create-canvas-painter.ts";
import {
    rasterScatterLayers,
    type ScatterLayer,
} from "../canvas/raster-scatter-layers.ts";
import type { DensityGrid } from "../density/density-grid.ts";
import type { SeriesView } from "../engine/engine-types.ts";
import type {
    ToWorker,
    WorkerFrame,
    WorkerPainted,
    WorkerPath,
    WorkerPort,
    WorkerSnapshot,
} from "./worker-protocol.ts";

export interface ServeWorkerPainterOptions {
    /** a clock in ms for the paint times; default `Date.now` */
    readonly now?: () => number;
}

interface Values {
    /** the values, with room after them for the appends to come (a tail is written in place) */
    x: Float64Array;
    y: Float64Array;
    /** the slots drawn: `first` to `length` */
    first: number;
    length: number;
    /** the page's slot 0 is this many slots before `x[0]` (a head dropped when the room ran out) */
    origin: number;
    /** the projected points, reused frame after frame */
    points: Float32Array;
}

/** Draws one line, area or rule series as the canvas painter's token mode does. */
function paintPath(
    context: CanvasDrawingContext,
    path: WorkerPath,
    frame: WorkerFrame,
): void {
    const [r, g, b, a] = path.color;
    const { base } = path;
    context.save();
    paintMark(
        context as CanvasRenderingContext2D,
        {
            seriesId: path.seriesId,
            kind: path.kind,
            points: path.points,
            length: path.length,
            bars: [],
            baseline: typeof base === "number" ? base : 0,
            base,
            // the part of the view a line, an area or a rule is traced by
            series: {
                downsampled: path.downsampled,
                curve: path.curve,
                connectGaps: path.connectGaps,
                orientation: path.orientation ?? "vertical",
            } as SeriesView,
        },
        {
            tokens: {
                color: `rgba(${r}, ${g}, ${b}, ${a})`,
                lineWidth: path.lineWidth,
                areaOpacity: path.areaOpacity,
                pointSize: 0,
                pointShape: path.pointShape ?? "square",
                dash: path.dash,
                barOpacity: 1,
                barRadius: 0,
                cap: path.cap ?? 0,
                valuePointSize: path.valuePointSize ?? 0,
                basePointSize: path.basePointSize ?? 0,
            },
            // the page folds the selection's fade into the opacity
            chartTokens: { series: {}, unselectedOpacity: path.opacity },
            selected: false,
            selecting: path.opacity < 1,
            plot: frame.plot,
            pixelRatio: frame.scaleX,
            scaleX: frame.scaleX,
            scaleY: frame.scaleY,
        },
    );
    context.restore();
}

/** Serves one painter's canvas on a worker scope; returns the cleanup. */
export function serveWorkerPainter(
    scope: WorkerPort,
    options: ServeWorkerPainterOptions = {},
): () => void {
    const now = options.now ?? Date.now;
    const values = new Map<string, Values>();
    let canvas: OffPageCanvas | undefined;
    let context: CanvasDrawingContext | null = null;
    let image: ImageData | undefined;
    let grid: DensityGrid | undefined;

    const paint = (frame: WorkerFrame): WorkerPainted => {
        const started = now();
        let points = 0;
        let densityCells = 0;
        if (canvas && context) {
            if (canvas.width !== frame.width) canvas.width = frame.width;
            if (canvas.height !== frame.height) canvas.height = frame.height;
            context.setTransform(1, 0, 0, 1, 0, 0);
            context.clearRect(0, 0, frame.width, frame.height);
            const { plot, scaleX, scaleY } = frame;
            const x = Math.round(plot.x * scaleX);
            const y = Math.round(plot.y * scaleY);
            const width = Math.round((plot.x + plot.width) * scaleX) - x;
            const height = Math.round((plot.y + plot.height) * scaleY) - y;
            if (width > 0 && height > 0 && frame.layers.length > 0) {
                if (image?.width === width && image.height === height) {
                    image.data.fill(0);
                } else {
                    image = context.createImageData(width, height);
                }
                const layers: ScatterLayer[] = [];
                for (const layer of frame.layers) {
                    const own = values.get(layer.seriesId);
                    if (!own) continue;
                    const { x: lineX, y: lineY } = layer;
                    const count = own.length - own.first;
                    if (own.points.length < 2 * count) {
                        own.points = new Float32Array(2 * count);
                    }
                    const projected = own.points;
                    for (let i = 0; i < count; i++) {
                        const at = own.first + i;
                        projected[2 * i] =
                            lineX.p0 +
                            lineX.a * ((own.x[at] as number) - lineX.d0);
                        projected[2 * i + 1] =
                            lineY.p0 +
                            lineY.a * ((own.y[at] as number) - lineY.d0);
                    }
                    points += count;
                    layers.push({
                        points: projected,
                        length: count,
                        color: layer.color,
                        opacity: layer.opacity,
                        size: layer.size,
                        shape: layer.shape,
                    });
                }
                const drawn = rasterScatterLayers(
                    { x, y, width, height, pixels: image.data },
                    layers,
                    scaleX,
                    scaleY,
                    frame.levelOfDetail,
                    grid,
                );
                grid = drawn.grid;
                densityCells = drawn.densityCells;
                context.putImageData(image, x, y);
            }
            if (width > 0 && height > 0 && frame.paths.length > 0) {
                // CSS pixels, clipped to the plot: the canvas painter's own frame
                context.setTransform(scaleX, 0, 0, scaleY, 0, 0);
                context.save();
                context.beginPath();
                context.rect(plot.x, plot.y, plot.width, plot.height);
                context.clip();
                for (const path of frame.paths) {
                    paintPath(context, path, frame);
                    points += path.length;
                }
                context.restore();
            }
        }
        return {
            type: "painted",
            id: frame.id,
            paintMs: now() - started,
            points,
            densityCells,
        };
    };

    /** answers a `snapshot` message: the canvas as the frames before it left it */
    const snapshot = (id: number) => {
        const fail = (error: unknown) =>
            scope.postMessage({
                type: "snapshot",
                id,
                error: String(error),
            } satisfies WorkerSnapshot);
        if (!canvas || !scope.createImageBitmap) {
            fail("the worker cannot copy its canvas");
            return;
        }
        // copied now (createImageBitmap reads its source when called), sent when ready
        scope
            .createImageBitmap(canvas as unknown as OffscreenCanvas)
            .then(
                (bitmap) =>
                    scope.postMessage(
                        {
                            type: "snapshot",
                            id,
                            bitmap,
                        } satisfies WorkerSnapshot,
                        { transfer: [bitmap] },
                    ),
                fail,
            );
    };

    const onMessage = (event: { readonly data?: unknown }) => {
        const message = event.data as ToWorker;
        switch (message.type) {
            case "canvas":
                canvas = message.canvas;
                context = canvas.getContext("2d");
                image = undefined;
                return;
            case "series":
                values.set(message.seriesId, {
                    x: message.x,
                    y: message.y,
                    first: 0,
                    length: message.length,
                    origin: 0,
                    points: new Float32Array(2 * message.length),
                });
                return;
            case "tail": {
                const own = values.get(message.seriesId);
                if (!own) return;
                const count = message.x.length;
                let at = message.at - own.origin;
                let first = Math.max(0, message.first - own.origin);
                if (at + count > own.x.length) {
                    // out of room: the values still shown move to the start of arrays with
                    // room for as many again
                    const kept = Math.max(0, at - first);
                    const size = Math.max(16, 2 * (kept + count));
                    const x = new Float64Array(size);
                    const y = new Float64Array(size);
                    x.set(own.x.subarray(first, first + kept));
                    y.set(own.y.subarray(first, first + kept));
                    own.x = x;
                    own.y = y;
                    own.origin += first;
                    at = kept;
                    first = 0;
                }
                own.x.set(message.x, at);
                own.y.set(message.y, at);
                own.first = first;
                own.length = at + count;
                return;
            }
            case "drop":
                values.delete(message.seriesId);
                return;
            case "snapshot":
                snapshot(message.id);
                return;
            case "frame":
                // always answer, or the page waits for this frame for good
                try {
                    scope.postMessage(paint(message.frame));
                } catch (error) {
                    scope.postMessage({
                        type: "painted",
                        id: message.frame.id,
                        paintMs: 0,
                        points: 0,
                        densityCells: 0,
                        error: String(error),
                    } satisfies WorkerPainted);
                }
                return;
        }
    };
    scope.addEventListener("message", onMessage);
    return () => scope.removeEventListener("message", onMessage);
}
