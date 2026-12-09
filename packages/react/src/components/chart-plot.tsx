import type { FocusLevel, PlotRect } from "@fragiola/charts";
import * as React from "react";
import {
    useChartContext,
    useEngineValue,
    useModelValue,
} from "../hooks/internal.ts";
import { useChartGesture } from "../hooks/use-chart-gesture.ts";
import {
    dataAttributes,
    type SvgPartProps,
    useRenderElement,
} from "../utils/use-render.ts";

/** The plot's state. */
export interface ChartPlotState {
    readonly zoomed: boolean;
    readonly panning: boolean;
    readonly brushing: boolean;
    readonly zooming: boolean;
    readonly hovering: boolean;
    /** the plot has the DOM focus */
    readonly focused: boolean;
    /** it has it from the keyboard (`:focus-visible`, or a key pressed after a click) */
    readonly focusVisible: boolean;
    /**
     * how deep the keyboard's focus is inside the plot: on the chart itself, on a series, or on
     * a point (`data-focus-level`)
     */
    readonly focusLevel: FocusLevel;
}

export type ChartPlotProps = SvgPartProps<ChartPlotState, SVGSVGElement> & {
    children?: React.ReactNode;
};

/** The id of the plot's clip path, for the series layer. */
export const PlotClipContext = React.createContext<string | undefined>(
    undefined,
);

/** @internal The plot area's rectangle in a clip path (re-renders when the plot moves only). */
export function PlotClip(props: { id: string }) {
    const plot: PlotRect = useEngineValue(
        ["view"],
        (engine) => engine.get("view").plot,
    );
    return (
        <defs data-charts-part="defs">
            <clipPath id={props.id} data-charts-part="plot-clip">
                <rect
                    data-charts-part="plot-clip-rect"
                    x={plot.x}
                    y={plot.y}
                    width={Math.max(0, plot.width)}
                    height={Math.max(0, plot.height)}
                />
            </clipPath>
        </defs>
    );
}

/**
 * `Chart.Plot`: the `svg` the chart draws in, over the whole root. The engine measures it and
 * listens to its gestures (wheel zoom, drag pan, shift-drag brush, hover, click to select,
 * double click to reset) and keys (`engine.get("keymap")`: the arrows, Home/End, PageUp/PageDown,
 * Enter, Space, Escape, +/-).
 *
 * It is the chart's one tab stop: `tabIndex={0}` and `role="group"` by default (pass another
 * `role` when the app's screen reader pass asks for one); its accessible name (`aria-label`) and
 * `aria-roledescription` are the app's text. The series and points have no element: the
 * keyboard's focus among them is model state (`data-focus-level`: `chart`, `series`, `point`),
 * shown by `Chart.FocusIndicator` and said by `Chart.LiveRegion`.
 *
 * Tab order is document order: the plot first, then the tab stops inside it (the brush handles,
 * `start` before `end` as the app renders them), then what the app puts after it (the legend's
 * items, the data table). Tab and Shift+Tab are never the chart's: they always leave it.
 */
export function ChartPlot(props: ChartPlotProps): React.ReactElement {
    const { children, ...rest } = props;
    const { engine } = useChartContext();
    const clipId = React.useId();
    const attach = React.useCallback(
        (element: Element | null) =>
            element ? engine.adapter.attach(element) : undefined,
        [engine],
    );
    const zoomed = useModelValue(
        (state) => Object.keys(state.viewport).length > 0,
    );
    const hovering = useEngineValue(["hover"], (engine) =>
        engine.is("hovering"),
    );
    const focused = useEngineValue(["focus"], (engine) => engine.is("focused"));
    const focusVisible = useEngineValue(["focus"], (engine) =>
        engine.is("focus-visible"),
    );
    const focusLevel = useModelValue(
        (state): FocusLevel =>
            state.focusedPoint
                ? "point"
                : state.focusedSeriesId !== undefined
                  ? "series"
                  : "chart",
    );
    const gesture = useChartGesture();
    const state: ChartPlotState = {
        zoomed,
        hovering,
        focused,
        focusVisible,
        focusLevel,
        ...gesture,
    };
    return useRenderElement("svg", rest, {
        state,
        ref: attach,
        props: {
            ...dataAttributes({
                "charts-part": "plot",
                zoomed,
                hovering,
                focused,
                "focus-visible": focusVisible,
                "focus-level": focusLevel,
                panning: gesture.panning,
                brushing: gesture.brushing,
                zooming: gesture.zooming,
            }),
            tabIndex: 0,
            role: "group",
            children: (
                <PlotClipContext.Provider value={clipId}>
                    <PlotClip id={clipId} />
                    {children}
                </PlotClipContext.Provider>
            ),
        },
        style: {
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            overflow: "hidden",
        },
    });
}
