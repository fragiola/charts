import type {
    BarOrientation,
    ChartTypes,
    Curve,
    SeriesView,
} from "@fragiola/charts";
import { type ComputedRef, computed, type MaybeRefOrGetter } from "vue";
import { dataAttributes } from "../utils/render.ts";
import { useModelValue, useSeriesView } from "./internal.ts";

/** A series part's state: the series as drawn, and whether a point of it is selected. */
export interface ChartSeriesState<T extends ChartTypes = ChartTypes> {
    readonly series: SeriesView<T>;
    readonly seriesId: T["seriesId"];
    /** its place among the document's series, from 1 (`data-series-index`) */
    readonly seriesIndex: number;
    readonly kind: SeriesView["kind"];
    /** how its line joins its points (`data-curve`) */
    readonly curve: Curve;
    /** it piles in a stack (`data-stacked`) */
    readonly stacked: boolean;
    /**
     * which way its bars or rules stand, or its line or area runs (`data-orientation` on a bar or
     * rule series, and on a horizontal line or area)
     */
    readonly orientation: BarOrientation;
    /** a point of this series is selected */
    readonly selected: boolean;
}

/**
 * The state of a series (the enclosing `Chart.Series` call's, or the one given: a value, a ref or
 * a getter) and its props (its `data-*`).
 */
export function useChartSeries<T extends ChartTypes = ChartTypes>(
    series?: MaybeRefOrGetter<SeriesView<T> | undefined>,
): {
    state: ComputedRef<ChartSeriesState<T>>;
    props: ComputedRef<Record<string, string>>;
} {
    const view = useSeriesView(
        series as MaybeRefOrGetter<SeriesView | undefined>,
    ) as ComputedRef<SeriesView<T>>;
    const selected = useModelValue((state) =>
        state.selection.some((point) => point.seriesId === view.value.seriesId),
    );
    const state = computed((): ChartSeriesState<T> => {
        const current = view.value;
        return {
            series: current,
            seriesId: current.seriesId,
            seriesIndex: current.index,
            kind: current.kind,
            curve: current.curve,
            stacked: current.stack !== undefined,
            orientation: current.orientation,
            selected: selected.value,
        };
    });
    const props = computed(() => {
        const { series: current, stacked } = state.value;
        // a bar and a rule stand one way, and so does a line or an area that runs along y; a line
        // and an area follow a curve
        const stands =
            current.kind === "bar" ||
            current.kind === "rule" ||
            current.orientation === "horizontal";
        const traced = current.kind === "line" || current.kind === "area";
        return dataAttributes({
            "series-id": current.seriesId,
            "series-index": current.index,
            kind: current.kind,
            curve: traced ? current.curve : undefined,
            orientation: stands ? current.orientation : undefined,
            stacked,
            selected: selected.value,
        });
    });
    return { state, props };
}
