import type { SeriesKind } from "@fragiola/charts";
import {
    createWebglPainter,
    type WebglHost,
    type WebglPainter,
} from "@fragiola/charts/webgl";
import type { ChartGesture } from "../composables/use-chart-gesture.ts";
import {
    type ChartPainterRef,
    definePainterPart,
} from "../utils/painter-part.ts";
import type { ChartComponent, PrimitiveProps } from "../utils/primitive.ts";
import type { RenderSlot } from "../utils/render.ts";

/** The WebGL canvas' state: the gesture under way. */
export type ChartWebglState = ChartGesture;

export interface ChartWebglProps extends PrimitiveProps {
    /** only the series of these kinds (read on mount); default every kind */
    kind?: SeriesKind | readonly SeriesKind[] | undefined;
    /** frames, pixel ratio, theme, style and the WebGL context; default: the canvas' window */
    host?: WebglHost | undefined;
    /** receives the painter (its `paint-stats`, `run("refresh-tokens")`), and null on unmount */
    painterRef?: ChartPainterRef<WebglPainter> | undefined;
}

export type ChartWebglSlots = RenderSlot<ChartWebglState>;

/**
 * `ChartWebgl` (`@fragiola/charts-vue/webgl`, the opt-in entry): a `canvas` over the whole root
 * that the core's WebGL painter draws the series on (scatter, line, area and bar), from the
 * chart's data uploaded once and zoomed by uniforms. Like `ChartCanvas` it takes no input and has
 * no accessible content: `Chart.Plot` over it takes the gestures and draws the hovered, selected
 * and focused points. Styled by the same CSS custom properties as the canvas' token mode.
 */
export const ChartWebgl: ChartComponent<ChartWebglProps, ChartWebglSlots> =
    definePainterPart<ChartWebglProps, WebglPainter, ChartWebglState>({
        name: "Webgl",
        part: "webgl",
        props: ["kind", "host"],
        create: ({ engine, model, data }, canvas, props) =>
            createWebglPainter({
                engine,
                model,
                data,
                canvas,
                ...(props.host ? { host: props.host } : {}),
                ...(props.kind !== undefined ? { kind: props.kind } : {}),
            }),
        gesture: true,
    });
