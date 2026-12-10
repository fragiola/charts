import type { Mark, MarkStyle } from "@fragiola/charts";
import {
    createMarksWebglPainter,
    type MarksWebglPainter,
    type WebglHost,
} from "@fragiola/charts/webgl";
import * as React from "react";
import { useChartContext, usePainterRegistry } from "../hooks/internal.ts";
import {
    type ChartGesture,
    useChartGesture,
} from "../hooks/use-chart-gesture.ts";
import {
    dataAttributes,
    type HtmlPartProps,
    useRenderElement,
} from "../utils/use-render.ts";

/** The WebGL marks canvas' state: the gesture under way. */
export type ChartMarksWebglState = ChartGesture;

interface ChartMarksWebglOwnProps {
    /** a mark's look, or null to skip it; a new function repaints, a stable one never does */
    markStyle: (mark: Mark) => MarkStyle | null;
    /** frames, pixel ratio and the WebGL context; default: the canvas' window (read on mount) */
    host?: WebglHost;
    /** receives the painter (its `stats()`), and null on unmount */
    painterRef?: React.Ref<MarksWebglPainter | null>;
}

export type ChartMarksWebglProps = ChartMarksWebglOwnProps &
    HtmlPartProps<
        ChartMarksWebglState,
        HTMLCanvasElement,
        keyof ChartMarksWebglOwnProps
    >;

function setRef<T>(ref: React.Ref<T | null> | undefined, value: T | null) {
    if (typeof ref === "function") ref(value);
    else if (ref) ref.current = value;
}

/**
 * `ChartMarksWebgl` (`@fragiola/charts-react/webgl`): a `canvas` over the whole root the core's WebGL
 * marks painter draws a layout's marks on (any family, from its mark buffers; a viewport
 * step sets uniforms only), under `Chart.Plot`. The hovered, selected and focused marks stay in
 * SVG over it (`Chart.Marks hovered`, `Chart.Marks selected`, `Chart.FocusIndicator`). The look
 * is the app's `markStyle`, as `ChartMarksCanvas`'.
 */
export function ChartMarksWebgl(
    props: ChartMarksWebglProps,
): React.ReactElement {
    const { markStyle, host, painterRef, ...rest } = props;
    const { engine } = useChartContext();
    const styleRef = React.useRef(markStyle);
    styleRef.current = markStyle;
    const optionsRef = React.useRef({ host, painterRef });
    optionsRef.current = { host, painterRef };
    const painterHolder = React.useRef<MarksWebglPainter | null>(null);

    const register = usePainterRegistry();
    const attach = React.useCallback(
        (element: HTMLCanvasElement | null) => {
            if (!element) return;
            const { host: givenHost, painterRef: givenRef } =
                optionsRef.current;
            const painter = createMarksWebglPainter({
                engine,
                canvas: element,
                style: (mark) => styleRef.current(mark),
                ...(givenHost ? { host: givenHost } : {}),
            });
            painterHolder.current = painter;
            setRef(givenRef, painter);
            const unlist = register(element, painter);
            return () => {
                unlist();
                painter.destroy();
                painterHolder.current = null;
                setRef(givenRef, null);
            };
        },
        [engine, register],
    );

    React.useEffect(() => {
        void markStyle;
        painterHolder.current?.run("repaint");
    }, [markStyle]);

    const gesture = useChartGesture();
    return useRenderElement("canvas", rest, {
        state: gesture,
        ref: attach as React.Ref<Element>,
        props: {
            ...dataAttributes({ "charts-part": "marks-webgl" }),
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
