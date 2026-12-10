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
import { dataAttributes } from "../utils/render.js";
import { type MaybeGetter, read, useEngineValue } from "./internal.svelte.js";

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
 * An axis' state and props (its `data-*`), as getters: the same objects while the axis, the plot
 * and the direction are. The id and the edge may be values or getters; `edge` defaults to
 * `bottom` for an x axis and `start` for a y axis.
 */
export function useChartAxis<T extends ChartTypes = ChartTypes>(
    axisId: MaybeGetter<T["axisId"]>,
    edge?: MaybeGetter<AxisEdge | undefined>,
): {
    readonly state: ChartAxisState<T>;
    readonly props: Record<string, string>;
} {
    const axis = useEngineValue(
        ["view"],
        (engine) => engine.get("view").axisBy[read(axisId) as string],
    );
    const plot = useEngineValue(["view"], (engine) => engine.get("view").plot);
    const direction = useEngineValue(
        ["view"],
        (engine) => engine.get("view").direction,
    );
    const state = $derived.by((): ChartAxisState<T> => {
        const view = axis.current as AxisView<T> | undefined;
        const dimension = view?.dimension ?? "x";
        const resolvedEdge =
            read(edge) ?? (dimension === "x" ? "bottom" : "start");
        return {
            axisId: read(axisId),
            dimension,
            ticks: view?.ticks ?? NO_TICKS,
            zoomed: view?.zoomed ?? false,
            plot: plot.current,
            edge: resolvedEdge,
            direction: direction.current,
            edgePosition: axisEdgePosition(
                plot.current,
                resolvedEdge,
                direction.current,
            ),
            interval: view?.interval,
            axis: view,
        };
    });
    const props = $derived(
        dataAttributes({
            "axis-id": state.axisId as string,
            dimension: state.dimension,
            edge: state.edge,
            zoomed: state.axis?.zoomed,
        }),
    );
    return {
        get state() {
            return state;
        },
        get props() {
            return props;
        },
    };
}
