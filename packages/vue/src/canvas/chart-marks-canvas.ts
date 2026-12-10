import type { Mark, MarkStyle } from "@fragiola/charts";
import {
    type CanvasHost,
    createMarksPainter,
    type MarksPainter,
} from "@fragiola/charts/canvas";
import type { ChartGesture } from "../composables/use-chart-gesture.ts";
import {
    type ChartPainterRef,
    definePainterPart,
} from "../utils/painter-part.ts";
import type { ChartComponent, PrimitiveProps } from "../utils/primitive.ts";
import type { RenderSlot } from "../utils/render.ts";

/** The marks canvas' state: the gesture under way. */
export type ChartMarksCanvasState = ChartGesture;

export interface ChartMarksCanvasProps extends PrimitiveProps {
    /** a mark's look, or null to skip it; a new function repaints, a stable one never does */
    markStyle: (mark: Mark) => MarkStyle | null;
    /** frames and pixel ratio; default: the canvas' window (read on mount) */
    host?: CanvasHost | undefined;
    /** receives the painter (its `stats()`), and null on unmount */
    painterRef?: ChartPainterRef<MarksPainter> | undefined;
}

export type ChartMarksCanvasSlots = RenderSlot<ChartMarksCanvasState>;

/**
 * `ChartMarksCanvas` (`@fragiola/charts-vue/canvas`): a `canvas` over the whole root the core's
 * marks painter draws a layout's marks on (a large network, a dense heatmap), under `Chart.Plot`.
 * The hovered, selected and focused marks stay in SVG over it (`Chart.Marks hovered`,
 * `Chart.Marks selected`, `Chart.FocusIndicator`). The look is the app's `markStyle`.
 */
export const ChartMarksCanvas: ChartComponent<
    ChartMarksCanvasProps,
    ChartMarksCanvasSlots
> = definePainterPart<
    ChartMarksCanvasProps,
    MarksPainter,
    ChartMarksCanvasState
>({
    name: "MarksCanvas",
    part: "marks-canvas",
    props: ["markStyle", "host"],
    create: ({ engine }, canvas, props) =>
        createMarksPainter({
            engine,
            canvas,
            // the function given now, whichever it is
            style: (mark) => props.markStyle(mark),
            ...(props.host ? { host: props.host } : {}),
        }),
    follow: {
        read: (props) => props.markStyle,
        run: (painter) => painter.run("repaint"),
    },
    gesture: true,
});
