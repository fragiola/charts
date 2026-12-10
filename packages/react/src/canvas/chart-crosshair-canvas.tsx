import {
    type CanvasHost,
    type CrosshairPainter,
    type CrosshairPaintFunction,
    createCrosshairPainter,
} from "@fragiola/charts/canvas";
import * as React from "react";
import { useChartContext, usePainterRegistry } from "../hooks/internal.ts";
import {
    dataAttributes,
    type HtmlPartProps,
    useRenderElement,
} from "../utils/use-render.ts";

/** The crosshair canvas has no state of its own: a pointer move never re-renders it. */
export type ChartCrosshairCanvasState = Record<never, never>;

interface ChartCrosshairCanvasOwnProps {
    /**
     * the lines through the hovered point: the vertical one (`"x"`, default), the horizontal one
     * (`"y"`), `"both"` or `"none"`; read on mount
     */
    lines?: "x" | "y" | "both" | "none";
    /** a ring on the hovered point (default true); read on mount */
    marker?: boolean;
    /**
     * draws the crosshair instead of the tokens (`--charts-crosshair-*` on this element); a new
     * function repaints, a stable one never does
     */
    paint?: CrosshairPaintFunction;
    /** frames, pixel ratio, theme and style; default: the canvas' window (read on mount) */
    host?: CanvasHost;
    /** receives the painter (`get("paint-stats")`, `run("repaint")`), and null on unmount */
    painterRef?: React.Ref<CrosshairPainter | null>;
}

export type ChartCrosshairCanvasProps = ChartCrosshairCanvasOwnProps &
    HtmlPartProps<
        ChartCrosshairCanvasState,
        HTMLCanvasElement,
        keyof ChartCrosshairCanvasOwnProps
    >;

function setRef<T>(ref: React.Ref<T | null> | undefined, value: T | null) {
    if (typeof ref === "function") ref(value);
    else if (ref) ref.current = value;
}

const NO_STATE: ChartCrosshairCanvasState = Object.freeze({});

/**
 * `ChartCrosshairCanvas` (`@fragiola/charts-react/canvas`): the crosshair on a `canvas` over the
 * whole root, drawn by the core's crosshair painter straight from the engine's hover, with no
 * React render and no DOM change per pointer move. For charts whose marks are painted
 * (`ChartCanvas`, `ChartWebgl`) and whose hover must cost nothing; `Chart.Crosshair` is the SVG
 * one, styled by CSS. Its look is tokens on this element (`--charts-crosshair-color`, `-width`,
 * `-dash`, `-marker-size`, `-marker-color`, `-marker-width`, `-marker-fill`) or `paint`. It is
 * decoration: the tooltip, the focus and everything a screen reader meets stay in the DOM.
 */
export function ChartCrosshairCanvas(
    props: ChartCrosshairCanvasProps,
): React.ReactElement {
    const { lines, marker, paint, host, painterRef, ...rest } = props;
    const { engine } = useChartContext();
    const paintRef = React.useRef(paint);
    paintRef.current = paint;
    const optionsRef = React.useRef({ lines, marker, host, painterRef });
    optionsRef.current = { lines, marker, host, painterRef };
    const painterHolder = React.useRef<CrosshairPainter | null>(null);
    const custom = paint !== undefined;

    const register = usePainterRegistry();
    const attach = React.useCallback(
        (element: HTMLCanvasElement | null) => {
            if (!element) return;
            const given = optionsRef.current;
            const painter = createCrosshairPainter({
                engine,
                canvas: element,
                ...(given.lines ? { lines: given.lines } : {}),
                ...(given.marker !== undefined ? { marker: given.marker } : {}),
                ...(given.host ? { host: given.host } : {}),
                ...(custom
                    ? {
                          paint: (context, state) =>
                              paintRef.current?.(context, state),
                      }
                    : {}),
            });
            painterHolder.current = painter;
            setRef(given.painterRef, painter);
            const unlist = register(element, painter);
            return () => {
                unlist();
                painter.destroy();
                painterHolder.current = null;
                setRef(given.painterRef, null);
            };
        },
        [engine, custom, register],
    );

    React.useEffect(() => {
        void paint;
        painterHolder.current?.run("repaint");
    }, [paint]);

    return useRenderElement("canvas", rest, {
        state: NO_STATE,
        ref: attach as React.Ref<Element>,
        props: {
            ...dataAttributes({ "charts-part": "crosshair-canvas" }),
            "aria-hidden": true,
        },
        style: {
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            pointerEvents: "none",
        },
    });
}
