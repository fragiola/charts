import type {
    BarOrientation,
    ChartTypes,
    Curve,
    SeriesView,
} from "@fragiola/charts";
import { dataAttributes } from "../utils/render.js";
import {
    type MaybeGetter,
    read,
    useModelValue,
    useSeriesView,
} from "./internal.svelte.js";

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
    /** which way its bars grow (`data-orientation` on a bar series) */
    readonly orientation: BarOrientation;
    /** a point of this series is selected */
    readonly selected: boolean;
}

/**
 * The state of a series (the enclosing `Chart.Series` call's, or the one given: a value or a
 * getter) and its props (its `data-*`), as getters: spread `{...series.props}`.
 */
export function useChartSeries<T extends ChartTypes = ChartTypes>(
    series?: MaybeGetter<SeriesView<T> | undefined>,
): {
    readonly state: ChartSeriesState<T>;
    readonly props: Record<string, string>;
} {
    const view = useSeriesView(() => read(series) as SeriesView | undefined);
    const selected = useModelValue((state) =>
        state.selection.some(
            (point) => point.seriesId === view.current.seriesId,
        ),
    );
    const state = $derived.by((): ChartSeriesState<T> => {
        const current = view.current as SeriesView<T>;
        return {
            series: current,
            seriesId: current.seriesId,
            seriesIndex: current.index,
            kind: current.kind,
            curve: current.curve,
            stacked: current.stack !== undefined,
            orientation: current.orientation,
            selected: selected.current,
        };
    });
    const props = $derived.by(() => {
        const { series: current, stacked } = state;
        const bar = current.kind === "bar";
        return dataAttributes({
            "series-id": current.seriesId,
            "series-index": current.index,
            kind: current.kind,
            curve:
                bar || current.kind === "scatter" ? undefined : current.curve,
            orientation: bar ? current.orientation : undefined,
            stacked,
            selected: selected.current,
        });
    });
    return {
        get state() {
            return state;
        },
        get props() {
            return props;
        },
    };
}
