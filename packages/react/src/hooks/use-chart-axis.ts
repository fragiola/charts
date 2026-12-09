import {
    type AxisEdge,
    type AxisView,
    axisEdgePosition,
    type ChartTypes,
    type Direction,
    type PlotRect,
    type Tick,
    type TimeInterval,
} from "@fragiola/charts";
import * as React from "react";
import { dataAttributes } from "../utils/use-render.ts";
import { useEngineValue } from "./internal.ts";

/** An axis part's state. */
export interface ChartAxisState<T extends ChartTypes = ChartTypes> {
    readonly axisId: T["axisId"];
    readonly dimension: "x" | "y";
    readonly ticks: readonly Tick[];
    readonly zoomed: boolean;
    /** the plot area, so the app can place the axis on its edge */
    readonly plot: PlotRect;
    readonly edge: AxisEdge;
    readonly direction: Direction;
    /** the edge's pixel: a y for `top`/`bottom`, an x for `start`/`end` */
    readonly edgePosition: number;
    /** a time axis' tick interval, to pick a format */
    readonly interval: TimeInterval | undefined;
    /** the axis as the engine drew it */
    readonly axis: AxisView<T> | undefined;
}

const NO_TICKS: readonly Tick[] = Object.freeze([]);

/**
 * An axis' state and props; re-renders only when the axis or the plot changes. `edge` defaults to
 * `bottom` for an x axis and `start` for a y axis.
 */
export function useChartAxis<T extends ChartTypes = ChartTypes>(
    axisId: T["axisId"],
    edge?: AxisEdge,
): {
    state: ChartAxisState<T>;
    props: Record<string, string>;
} {
    const axis = useEngineValue(
        ["view"],
        (engine) => engine.get("view").axisBy[axisId],
    ) as AxisView<T> | undefined;
    const plot = useEngineValue(["view"], (engine) => engine.get("view").plot);
    const direction = useEngineValue(
        ["view"],
        (engine) => engine.get("view").direction,
    );
    const dimension = axis?.dimension ?? "x";
    const resolvedEdge = edge ?? (dimension === "x" ? "bottom" : "start");
    // the same objects while the axis, the plot and the direction are: a tick's children are
    // called again only for a change of theirs
    return React.useMemo(
        () => ({
            state: {
                axisId,
                dimension,
                ticks: axis?.ticks ?? NO_TICKS,
                zoomed: axis?.zoomed ?? false,
                plot,
                edge: resolvedEdge,
                direction,
                edgePosition: axisEdgePosition(plot, resolvedEdge, direction),
                interval: axis?.interval,
                axis,
            },
            props: dataAttributes({
                "axis-id": axisId,
                dimension,
                edge: resolvedEdge,
                zoomed: axis?.zoomed,
            }),
        }),
        [axisId, axis, plot, direction, dimension, resolvedEdge],
    );
}
