import type { ChartTypes, Tick } from "@fragiola/charts";
import type * as React from "react";
import { type ChartAxisState, useChartAxis } from "../hooks/use-chart-axis.ts";
import {
    dataAttributes,
    type SvgPartProps,
    useRenderElement,
} from "../utils/use-render.ts";

/** A gridline's state. */
export interface ChartGridlineState<T extends ChartTypes = ChartTypes> {
    readonly tick: Tick;
    readonly axis: ChartAxisState<T>;
}

export type ChartGridlinesProps<T extends ChartTypes = ChartTypes> =
    SvgPartProps<ChartAxisState<T>, SVGGElement> & {
        axisId: T["axisId"];
        /** each gridline's class name, or a function of its state */
        lineClassName?:
            | string
            | ((state: ChartGridlineState<T>) => string | undefined);
    };

function Gridline(props: {
    tick: Tick;
    axis: ChartAxisState;
    className: ChartGridlinesProps["lineClassName"];
}) {
    const { tick, axis } = props;
    const { plot } = axis;
    const line =
        axis.dimension === "x"
            ? {
                  x1: tick.position,
                  x2: tick.position,
                  y1: plot.y,
                  y2: plot.y + plot.height,
              }
            : {
                  x1: plot.x,
                  x2: plot.x + plot.width,
                  y1: tick.position,
                  y2: tick.position,
              };
    return useRenderElement(
        "line",
        { className: props.className },
        {
            state: { tick, axis },
            props: {
                ...dataAttributes({
                    "charts-part": "gridline",
                    dimension: axis.dimension,
                }),
                ...line,
            },
        },
    );
}

/**
 * `Chart.Gridlines`: a `line` across the plot at each tick of an axis. The `g` carries
 * `data-axis-id`, `data-dimension` and, while the axis is zoomed, `data-zoomed`.
 */
export function ChartGridlines<T extends ChartTypes = ChartTypes>(
    props: ChartGridlinesProps<T>,
): React.ReactElement {
    const { axisId, lineClassName, ...rest } = props;
    const { state, props: axisProps } = useChartAxis<T>(axisId);
    // the axis' attributes but its edge: gridlines cross the plot, they are on no edge
    const { "data-edge": _edge, ...own } = axisProps;
    return useRenderElement("g", rest, {
        state,
        props: {
            ...own,
            "data-charts-part": "gridlines",
            children: state.ticks.map((tick) => (
                <Gridline
                    key={tick.value}
                    tick={tick}
                    axis={state as ChartAxisState}
                    className={
                        lineClassName as ChartGridlinesProps["lineClassName"]
                    }
                />
            )),
        },
    });
}
