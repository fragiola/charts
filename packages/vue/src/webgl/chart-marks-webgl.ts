import type { Mark, MarkStyle } from "@fragiola/charts";
import {
    createMarksWebglPainter,
    type MarksWebglPainter,
    type WebglHost,
} from "@fragiola/charts/webgl";
import type { ChartGesture } from "../composables/use-chart-gesture.ts";
import {
    type ChartPainterRef,
    definePainterPart,
} from "../utils/painter-part.ts";
import type { ChartComponent, PrimitiveProps } from "../utils/primitive.ts";
import type { RenderSlot } from "../utils/render.ts";

/** The WebGL marks canvas' state: the gesture under way. */
export type ChartMarksWebglState = ChartGesture;

export interface ChartMarksWebglProps extends PrimitiveProps {
    /** a mark's look, or null to skip it; a new function repaints, a stable one never does */
    markStyle: (mark: Mark) => MarkStyle | null;
    /** frames, pixel ratio and the WebGL context; default: the canvas' window (read on mount) */
    host?: WebglHost | undefined;
    /** receives the painter (its `stats()`), and null on unmount */
    painterRef?: ChartPainterRef<MarksWebglPainter> | undefined;
}

export type ChartMarksWebglSlots = RenderSlot<ChartMarksWebglState>;

/**
 * `ChartMarksWebgl` (`@fragiola/charts-vue/webgl`): a `canvas` over the whole root the core's
 * WebGL marks painter draws a layout's marks on (any family, from its mark buffers; a viewport
 * step sets uniforms only), under `Chart.Plot`. The hovered, selected and focused marks stay in
 * SVG over it (`Chart.Marks hovered`, `Chart.Marks selected`, `Chart.FocusIndicator`). The look is
 * the app's `markStyle`, as `ChartMarksCanvas`'.
 */
export const ChartMarksWebgl: ChartComponent<
    ChartMarksWebglProps,
    ChartMarksWebglSlots
> = definePainterPart<
    ChartMarksWebglProps,
    MarksWebglPainter,
    ChartMarksWebglState
>({
    name: "MarksWebgl",
    part: "marks-webgl",
    props: ["markStyle", "host"],
    create: ({ engine }, canvas, props) =>
        createMarksWebglPainter({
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
