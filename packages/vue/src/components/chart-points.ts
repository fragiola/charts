import {
    type ChartPointDatum,
    type ChartTypes,
    drawnPoints,
    type PointShape,
    type SeriesView,
} from "@fragiola/charts";
import { computed, h } from "vue";
import { useChartInternal, useSeriesView } from "../composables/internal.ts";
import { MemoCall, memoSlot, type ScopeNames } from "../utils/memo-call.ts";
import {
    type ChartComponent,
    definePrimitive,
    type SlotFunction,
} from "../utils/primitive.ts";
import { ChartPoint } from "./chart-point.ts";

export interface ChartPointsProps<T extends ChartTypes = ChartTypes> {
    /** the series (default: the enclosing `Chart.Series` call's) */
    series?: SeriesView<T> | undefined;
    /** the default points' shape (`Chart.Point`'s `shape`; default a circle) */
    shape?: PointShape | undefined;
    /** the most points drawn as elements: a series drawing more renders none. Default 5000 */
    max?: number | undefined;
    /**
     * which end of each mark: `"value"` (default), or `"base"`, where it starts (a rule's base
     * end: a dumbbell's other head; a ranged area's lower edge)
     */
    end?: "value" | "base" | undefined;
}

export interface ChartPointsSlots<T extends ChartTypes = ChartTypes> {
    /** called per drawn point (`<Chart.Point :point="point" />`); without it, a bare `Chart.Point` */
    default?: SlotFunction<{ point: ChartPointDatum<T> }>;
}

const NAMES: ScopeNames = ["point"];

/**
 * `Chart.Points`: a series' points, one `Chart.Point` (or the app's slot) each. For small sets:
 * while the series is downsampled, or draws more than `max` points, it renders none. A missing
 * value draws no point. With `end="base"` the points are where each mark starts: a rule's base
 * end, a ranged area's lower edge. It renders no element of its own.
 */
export const ChartPoints: ChartComponent<ChartPointsProps, ChartPointsSlots> =
    definePrimitive<ChartPointsProps, ChartPointsSlots>(
        "Points",
        ["series", "shape", "max", "end"],
        (props, { slots }) => {
            const internal = useChartInternal();
            const view = useSeriesView(() => props.series);
            const render = memoSlot(slots);
            const shaped = computed(() => {
                const shape = props.shape;
                return (scope: { point: ChartPointDatum }) =>
                    h(ChartPoint, { point: scope.point, shape });
            });
            const points = computed(() =>
                drawnPoints(
                    view.value,
                    internal.current.value.data,
                    props.max ?? 5000,
                    props.end ?? "value",
                ),
            );
            return () => {
                const call = render() ?? shaped.value;
                return points.value.map((point) =>
                    h(MemoCall, {
                        key: point.index,
                        render: call,
                        names: NAMES,
                        a: point,
                    }),
                );
            };
        },
    );
