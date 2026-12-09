import {
    type ChartPointDatum,
    type ChartTypes,
    selectedPoints,
} from "@fragiola/charts";
import { computed, h, inject } from "vue";
import {
    PlotClipKey,
    useChartInternal,
    useModelValue,
} from "../composables/internal.ts";
import { useChartView } from "../composables/use-chart-view.ts";
import { MemoCall, memoSlot, type ScopeNames } from "../utils/memo-call.ts";
import {
    type ChartComponent,
    definePrimitive,
    type PrimitiveProps,
    type SlotFunction,
} from "../utils/primitive.ts";
import {
    dataAttributes,
    type RenderSlot,
    renderElement,
} from "../utils/render.ts";
import { ChartPoint } from "./chart-point.ts";

/** The selected points' layer state. */
export interface ChartSelectedPointsState {
    readonly count: number;
}

export type ChartSelectedPointsProps = PrimitiveProps;

export interface ChartSelectedPointsSlots<T extends ChartTypes = ChartTypes>
    extends RenderSlot<ChartSelectedPointsState> {
    /** called per selected point of a visible series; without it, a bare `Chart.Point` */
    default?: SlotFunction<{ point: ChartPointDatum<T> }>;
}

const NAMES: ScopeNames = ["point"];
const defaultPoint = (scope: { point: ChartPointDatum }) =>
    h(ChartPoint, { point: scope.point });

/**
 * `Chart.SelectedPoints`: a `g` (clipped to the plot) with a mark per selected point, wherever
 * the series is drawn: the way a canvas chart shows its selection in the DOM layer. A point of a
 * hidden series, or past its data's end, is left out.
 */
export const ChartSelectedPoints: ChartComponent<
    ChartSelectedPointsProps,
    ChartSelectedPointsSlots
> = definePrimitive<ChartSelectedPointsProps, ChartSelectedPointsSlots>(
    "SelectedPoints",
    ["as"],
    (props, { attrs, slots }) => {
        const internal = useChartInternal();
        const clipId = inject(PlotClipKey, undefined);
        const selection = useModelValue((state) => state.selection);
        const view = useChartView();
        const points = computed(() =>
            selectedPoints(
                selection.value,
                view.value,
                internal.current.value.data,
            ),
        );
        const render = memoSlot(slots);
        return () => {
            const call = render() ?? defaultPoint;
            return renderElement({
                tag: "g",
                as: props.as,
                attrs,
                render: slots.render,
                state: { count: points.value.length },
                props: {
                    ...dataAttributes({ "charts-part": "selected-points" }),
                    "clip-path": clipId ? `url(#${clipId})` : undefined,
                },
                children: () =>
                    points.value.map((point) =>
                        h(MemoCall, {
                            key: `${point.seriesId}\u0000${point.index}`,
                            render: call,
                            names: NAMES,
                            a: point,
                        }),
                    ),
            });
        };
    },
);
