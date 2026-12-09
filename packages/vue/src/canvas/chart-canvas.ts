import type { SeriesKind } from "@fragiola/charts";
import {
    type CanvasHost,
    type CanvasPainter,
    createCanvasPainter,
    type PaintFunction,
} from "@fragiola/charts/canvas";
import type { ChartGesture } from "../composables/use-chart-gesture.ts";
import {
    type ChartPainterRef,
    definePainterPart,
} from "../utils/painter-part.ts";
import type { ChartComponent, PrimitiveProps } from "../utils/primitive.ts";
import type { RenderSlot } from "../utils/render.ts";

/** The canvas' state: the gesture under way. */
export type ChartCanvasState = ChartGesture;

export interface ChartCanvasProps extends PrimitiveProps {
    /** paint function mode: draws each series; default token mode (`paintMark`) */
    paint?: PaintFunction | undefined;
    /** only the series of these kinds (read on mount); default: every series */
    kind?: SeriesKind | readonly SeriesKind[] | undefined;
    /** frames, pixel ratio, theme and style; default: the canvas' window (read on mount) */
    host?: CanvasHost | undefined;
    /** receives the painter (its `paint-stats`, `run("refresh-tokens")`), and null on unmount */
    painterRef?: ChartPainterRef<CanvasPainter> | undefined;
    /**
     * From how many scatter points the painter paints progressively (exact frames a chunk at a
     * time, gesture steps from a density pyramid); default 2 000 000, `false` never (read on
     * mount)
     */
    progressive?: number | false | undefined;
}

export type ChartCanvasSlots = RenderSlot<ChartCanvasState>;

/**
 * `ChartCanvas` (`@fragiola/charts-vue/canvas`, the opt-in entry): a `canvas` over the whole root
 * the core's painter draws the series on, under `Chart.Plot`. It takes no pointer input: the plot
 * over it takes the gestures, and the hovered, selected and focused points are drawn there, in
 * SVG. The look comes from CSS custom properties on the canvas (token mode: give it a class that
 * sets `--charts-series-<id>-color`, ...) or from `paint`. The painter draws on the engine's
 * changes itself, never through a Vue render.
 */
export const ChartCanvas: ChartComponent<ChartCanvasProps, ChartCanvasSlots> =
    definePainterPart<ChartCanvasProps, CanvasPainter, ChartCanvasState>({
        name: "Canvas",
        part: "canvas",
        props: ["paint", "kind", "host", "progressive"],
        create: ({ engine, model, data }, canvas, props) =>
            createCanvasPainter({
                engine,
                model,
                data,
                canvas,
                ...(props.progressive !== undefined
                    ? { progressive: props.progressive }
                    : {}),
                ...(props.host ? { host: props.host } : {}),
                ...(props.paint ? { paint: props.paint } : {}),
                ...(props.kind !== undefined ? { kind: props.kind } : {}),
            }),
        follow: {
            read: (props) => props.paint,
            run: (painter, props) =>
                painter.run("set-paint", { paint: props.paint }),
        },
        gesture: true,
        data: (props) => ({ mode: props.paint ? "paint" : "tokens" }),
    });
