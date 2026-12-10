// The messages between the worker painter (on the page) and its worker: the canvas once, each
// scatter series' values once (again when the data is replaced, and only the tail of an append),
// then one small frame message per paint: the axes' lines, the plot, the backing store and each
// series' look. The worker projects and rasters the scatter points; the page never sends them
// projected. A line or an area comes as the view's own points (downsampled to the plot's pixels,
// a few per pixel column at most), transferred, and the worker strokes and fills them with the
// canvas painter's own code; so does a rule series (its value ends and base ends, one per point).
import type { AxisLine } from "../canvas/axis-line.ts";
import type { OffPageCanvas } from "../canvas/canvas-host.ts";
import type { Rgba } from "../canvas/raster-points.ts";
import type { PointShape } from "../canvas/read-chart-tokens.ts";
import type { Curve } from "../curve/curve.ts";
import type { BarOrientation } from "../model/bar-orientation.ts";

/** The end of a message channel: a `Worker` on the page, the worker's own scope inside it. */
export interface WorkerPort {
    /** the options form, which a `Worker`, a message port and a worker's own scope all take */
    postMessage(
        message: unknown,
        options?: { transfer?: Transferable[] },
    ): void;
    /** "error" and "messageerror" come from a `Worker` (its script failed, a message could not be read) */
    addEventListener(
        type: "message" | "error" | "messageerror",
        listener: (event: { readonly data?: unknown }) => void,
    ): void;
    removeEventListener(
        type: "message" | "error" | "messageerror",
        listener: (event: { readonly data?: unknown }) => void,
    ): void;
    /** stops the worker (a `Worker` has it; the painter calls it on destroy) */
    terminate?(): void;
    /**
     * a copy of the worker's canvas (a worker's own scope has it): what it answers a `snapshot`
     * message with; without it the answer is an error
     */
    createImageBitmap?(source: OffscreenCanvas): Promise<ImageBitmap>;
}

/** One series' look and axes in a frame. */
export interface WorkerLayer {
    readonly seriesId: string;
    readonly x: AxisLine;
    readonly y: AxisLine;
    readonly color: Rgba;
    readonly opacity: number;
    readonly size: number;
    readonly shape: PointShape;
}

/** One line, area or rule series in a frame: the view's points, in CSS pixels, and its look. */
export interface WorkerPath {
    readonly seriesId: string;
    readonly kind: "line" | "area" | "rule";
    /** interleaved `[x0, y0, ...]` (`NaN`: a gap) */
    readonly points: Float32Array;
    readonly length: number;
    /** an area's lower edge: a pixel, or a stacked or ranged area's own points; a rule's base ends */
    readonly base:
        | number
        | { readonly points: Float32Array; readonly length: number };
    readonly curve: Curve;
    /** the points are a sample of the data: drawn straight, as their envelope */
    readonly downsampled: boolean;
    readonly connectGaps: boolean;
    readonly color: Rgba;
    readonly opacity: number;
    readonly lineWidth: number;
    /** the line's dash, lengths in CSS pixels; empty: solid */
    readonly dash: readonly number[];
    readonly areaOpacity: number;
    /**
     * which way a rule stands, or a line or an area runs (horizontal: along y); a rule's caps'
     * length and heads (CSS pixels, 0: none)
     */
    readonly orientation?: BarOrientation;
    readonly cap?: number;
    readonly valuePointSize?: number;
    readonly basePointSize?: number;
    readonly pointShape?: PointShape;
}

export interface WorkerFrame {
    readonly id: number;
    /** the backing store, device pixels, and its device pixels per CSS pixel */
    readonly width: number;
    readonly height: number;
    readonly scaleX: number;
    readonly scaleY: number;
    /** the plot, CSS pixels */
    readonly plot: {
        readonly x: number;
        readonly y: number;
        readonly width: number;
        readonly height: number;
    };
    readonly levelOfDetail: boolean;
    /** the scatter series, under every other mark */
    readonly layers: readonly WorkerLayer[];
    /** the lines and areas, in drawing order */
    readonly paths: readonly WorkerPath[];
}

export type ToWorker =
    | { readonly type: "canvas"; readonly canvas: OffPageCanvas }
    | {
          readonly type: "series";
          readonly seriesId: string;
          readonly x: Float64Array;
          readonly y: Float64Array;
          readonly length: number;
      }
    | {
          /**
           * an append: the values from slot `at` on (slot 0 is the first value of the last
           * "series" message), and the slot the series starts at now (a dropped head)
           */
          readonly type: "tail";
          readonly seriesId: string;
          readonly at: number;
          readonly first: number;
          readonly x: Float64Array;
          readonly y: Float64Array;
      }
    | { readonly type: "drop"; readonly seriesId: string }
    | { readonly type: "frame"; readonly frame: WorkerFrame }
    /** the canvas' picture after the frames sent before it (`painter.snapshot()`) */
    | { readonly type: "snapshot"; readonly id: number };

export interface WorkerPainted {
    readonly type: "painted";
    readonly id: number;
    /** the worker's time for the frame (projection, raster, put), ms */
    readonly paintMs: number;
    readonly points: number;
    readonly densityCells: number;
    /** set when the paint threw: the page stops sending frames */
    readonly error?: string;
}

/** The worker's answer to a `snapshot` message: the canvas' picture, transferred, or why not. */
export interface WorkerSnapshot {
    readonly type: "snapshot";
    readonly id: number;
    readonly bitmap?: ImageBitmap;
    readonly error?: string;
}
