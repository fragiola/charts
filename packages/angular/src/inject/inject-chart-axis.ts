import { computed, type Signal } from "@angular/core";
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
    type AttributeRecord,
    dataAttributes,
} from "../utils/bind-attributes.ts";
import { bindOnHost } from "../utils/bind-host.ts";
import { readValue, type ValueOrSignal } from "../utils/value-or-signal.ts";
import {
    type ChartInternal,
    engineValue,
    injectChartInternal,
} from "./internal.ts";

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

/** @internal An axis' state and its `data-*`, binding nothing. */
export function chartAxis(
    internal: ChartInternal,
    axisId: () => string,
    edge: () => AxisEdge | undefined,
): { state: Signal<ChartAxisState>; props: Signal<AttributeRecord> } {
    const axis = engineValue(
        internal,
        ["view"],
        (engine) => engine.get("view").axisBy[axisId()],
    );
    const plot = engineValue(
        internal,
        ["view"],
        (engine) => engine.get("view").plot,
    );
    const direction = engineValue(
        internal,
        ["view"],
        (engine) => engine.get("view").direction,
    );
    // the same object while the axis, the plot and the direction are: a tick's view is rendered
    // again only for a change of theirs
    const state = computed((): ChartAxisState => {
        const drawn = axis();
        const dimension = drawn?.dimension ?? "x";
        const resolved = edge() ?? (dimension === "x" ? "bottom" : "start");
        return {
            axisId: axisId(),
            dimension,
            ticks: drawn?.ticks ?? NO_TICKS,
            zoomed: drawn?.zoomed ?? false,
            plot: plot(),
            edge: resolved,
            direction: direction(),
            edgePosition: axisEdgePosition(plot(), resolved, direction()),
            interval: drawn?.interval,
            axis: drawn,
        };
    });
    const props = computed(() =>
        dataAttributes({
            "axis-id": state().axisId,
            dimension: state().dimension,
            edge: state().edge,
            zoomed: state().axis?.zoomed,
        }),
    );
    return { state, props };
}

/**
 * An axis' state and props (its `data-*`), as signals that change only when the axis, the plot
 * or the direction does; the props are bound on the host of the directive or component it is
 * called in. `edge` defaults to `bottom` for an x axis and `start` for a y axis. The id and the
 * edge may be values, signals or getters.
 */
export function injectChartAxis<T extends ChartTypes = ChartTypes>(
    axisId: ValueOrSignal<T["axisId"]>,
    edge?: ValueOrSignal<AxisEdge | undefined>,
): {
    state: Signal<ChartAxisState<T>>;
    props: Signal<AttributeRecord>;
} {
    const part = chartAxis(
        injectChartInternal(),
        () => readValue(axisId as ValueOrSignal<string>),
        () => (edge === undefined ? undefined : readValue(edge)),
    );
    bindOnHost(part.props);
    return part as {
        state: Signal<ChartAxisState<T>>;
        props: Signal<AttributeRecord>;
    };
}
