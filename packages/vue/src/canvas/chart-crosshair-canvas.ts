import {
    type CanvasHost,
    type CrosshairPainter,
    type CrosshairPaintFunction,
    createCrosshairPainter,
} from "@fragiola/charts/canvas";
import {
    type ChartPainterRef,
    definePainterPart,
} from "../utils/painter-part.ts";
import type { ChartComponent, PrimitiveProps } from "../utils/primitive.ts";
import type { RenderSlot } from "../utils/render.ts";

/** The crosshair canvas has no state of its own: a pointer move never renders it again. */
export type ChartCrosshairCanvasState = Record<never, never>;

export interface ChartCrosshairCanvasProps extends PrimitiveProps {
    /**
     * the lines through the hovered point: the vertical one (`"x"`, default), the horizontal one
     * (`"y"`), `"both"` or `"none"`; read on mount
     */
    lines?: "x" | "y" | "both" | "none" | undefined;
    /** a ring on the hovered point (default true); read on mount */
    marker?: boolean | undefined;
    /**
     * draws the crosshair instead of the tokens (`--charts-crosshair-*` on this element); a new
     * function repaints, a stable one never does
     */
    paint?: CrosshairPaintFunction | undefined;
    /** frames, pixel ratio, theme and style; default: the canvas' window (read on mount) */
    host?: CanvasHost | undefined;
    /** receives the painter (`get("paint-stats")`, `run("repaint")`), and null on unmount */
    painterRef?: ChartPainterRef<CrosshairPainter> | undefined;
}

export type ChartCrosshairCanvasSlots = RenderSlot<ChartCrosshairCanvasState>;

/**
 * `ChartCrosshairCanvas` (`@fragiola/charts-vue/canvas`): the crosshair on a `canvas` over the
 * whole root, drawn by the core's crosshair painter straight from the engine's hover, with no Vue
 * render and no DOM change per pointer move. For charts whose marks are painted (`ChartCanvas`,
 * `ChartWebgl`) and whose hover must cost nothing; `Chart.Crosshair` is the SVG one, styled by
 * CSS. Its look is tokens on this element (`--charts-crosshair-color`, `-width`, `-dash`,
 * `-marker-size`, `-marker-color`, `-marker-width`, `-marker-fill`) or `paint`. It is decoration:
 * the tooltip, the focus and everything a screen reader meets stay in the DOM.
 */
export const ChartCrosshairCanvas: ChartComponent<
    ChartCrosshairCanvasProps,
    ChartCrosshairCanvasSlots
> = definePainterPart<
    ChartCrosshairCanvasProps,
    CrosshairPainter,
    ChartCrosshairCanvasState
>({
    name: "CrosshairCanvas",
    part: "crosshair-canvas",
    props: ["lines", "marker", "paint", "host"],
    booleans: ["marker"],
    create: ({ engine }, canvas, props) =>
        createCrosshairPainter({
            engine,
            canvas,
            ...(props.lines ? { lines: props.lines } : {}),
            ...(props.marker !== undefined ? { marker: props.marker } : {}),
            ...(props.host ? { host: props.host } : {}),
            // the function given now, whichever it is
            ...(props.paint !== undefined
                ? {
                      paint: (context, state) => props.paint?.(context, state),
                  }
                : {}),
        }),
    // tokens or a function: another painter
    deps: (props) => [props.paint !== undefined],
    follow: {
        read: (props) => props.paint,
        run: (painter) => painter.run("repaint"),
    },
});
