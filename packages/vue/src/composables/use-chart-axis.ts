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
import {
    type ComputedRef,
    computed,
    type MaybeRefOrGetter,
    toValue,
} from "vue";
import { dataAttributes } from "../utils/render.ts";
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
 * An axis' state and props (its `data-*`), as computeds that change only when the axis, the plot
 * or the direction does. `edge` defaults to `bottom` for an x axis and `start` for a y axis. The
 * id and the edge may be values, refs or getters.
 */
export function useChartAxis<T extends ChartTypes = ChartTypes>(
    axisId: MaybeRefOrGetter<T["axisId"]>,
    edge?: MaybeRefOrGetter<AxisEdge | undefined>,
): {
    state: ComputedRef<ChartAxisState<T>>;
    props: ComputedRef<Record<string, string>>;
} {
    const axis = useEngineValue(
        ["view"],
        (engine) => engine.get("view").axisBy[toValue(axisId)],
    );
    const plot = useEngineValue(["view"], (engine) => engine.get("view").plot);
    const direction = useEngineValue(
        ["view"],
        (engine) => engine.get("view").direction,
    );
    // the same object while the axis, the plot and the direction are: a tick's slot is called
    // again only for a change of theirs
    const state = computed((): ChartAxisState<T> => {
        const drawn = axis.value as AxisView<T> | undefined;
        const dimension = drawn?.dimension ?? "x";
        const resolved =
            toValue(edge) ?? (dimension === "x" ? "bottom" : "start");
        return {
            axisId: toValue(axisId),
            dimension,
            ticks: drawn?.ticks ?? NO_TICKS,
            zoomed: drawn?.zoomed ?? false,
            plot: plot.value,
            edge: resolved,
            direction: direction.value,
            edgePosition: axisEdgePosition(
                plot.value,
                resolved,
                direction.value,
            ),
            interval: drawn?.interval,
            axis: drawn,
        };
    });
    const props = computed(() =>
        dataAttributes({
            "axis-id": state.value.axisId,
            dimension: state.value.dimension,
            edge: state.value.edge,
            zoomed: state.value.axis?.zoomed,
        }),
    );
    return { state, props };
}
