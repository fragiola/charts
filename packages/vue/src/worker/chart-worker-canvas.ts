import type { SeriesKind } from "@fragiola/charts";
import {
    createWorkerPainter,
    type WorkerPainter,
    type WorkerPainterHost,
    type WorkerPort,
} from "@fragiola/charts/worker";
import type { ChartGesture } from "../composables/use-chart-gesture.ts";
import {
    type ChartPainterRef,
    definePainterPart,
} from "../utils/painter-part.ts";
import type { ChartComponent, PrimitiveProps } from "../utils/primitive.ts";
import type { RenderSlot } from "../utils/render.ts";

/** The worker canvas' state: the gesture under way. */
export type ChartWorkerCanvasState = ChartGesture;

export interface ChartWorkerCanvasProps extends PrimitiveProps {
    /**
     * Starts the worker, a script calling `serveWorkerPainter(self)` (read on mount); undefined:
     * the canvas painter paints on the main thread
     */
    worker: () => WorkerPort | undefined;
    /** only the series of these kinds (read on mount); default every kind (bars are never drawn) */
    kind?: SeriesKind | readonly SeriesKind[] | undefined;
    /** frames, pixel ratio, theme, style and colours; default: the canvas' window */
    host?: WorkerPainterHost | undefined;
    /** receives the painter (its `paint-stats`, `run("refresh-tokens")`), and null on unmount */
    painterRef?: ChartPainterRef<WorkerPainter> | undefined;
}

export type ChartWorkerCanvasSlots = RenderSlot<ChartWorkerCanvasState>;

/**
 * `ChartWorkerCanvas` (`@fragiola/charts-vue/worker`, the opt-in entry): a `canvas` over the whole
 * root handed to a worker that paints the scatter, line and area series (the core's worker
 * painter), so the main thread keeps only the engine, the DOM marks and one small message per
 * frame. A bar series is not drawn: `painter.get("unsupported")` lists it, for another renderer.
 * Like `ChartCanvas` it takes no input and has no accessible content. Styled by the canvas' token
 * mode. A canvas is handed to a worker once: when `Chart.Root` makes another engine (another
 * document, model, data or gesture option), the part renders another canvas for another worker
 * and the old worker is stopped.
 */
export const ChartWorkerCanvas: ChartComponent<
    ChartWorkerCanvasProps,
    ChartWorkerCanvasSlots
> = definePainterPart<
    ChartWorkerCanvasProps,
    WorkerPainter,
    ChartWorkerCanvasState
>({
    name: "WorkerCanvas",
    part: "worker-canvas",
    props: ["worker", "kind", "host"],
    create: ({ engine, model, data }, canvas, props) =>
        createWorkerPainter({
            engine,
            model,
            data,
            canvas,
            worker: props.worker,
            ...(props.host ? { host: props.host } : {}),
            ...(props.kind !== undefined ? { kind: props.kind } : {}),
        }),
    gesture: true,
    perEngine: true,
});
