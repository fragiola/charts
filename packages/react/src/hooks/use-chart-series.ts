import type { SeriesView } from "@fragiola/charts";
import { dataAttributes } from "../utils/use-render.ts";
import { useModelValue, useSeriesView } from "./internal.ts";

/** A series part's state: the series as drawn, and whether a point of it is selected. */
export interface ChartSeriesState {
    readonly series: SeriesView;
    readonly seriesId: string;
    /** its place among the document's series, from 1 (`data-series-index`) */
    readonly seriesIndex: number;
    readonly kind: SeriesView["kind"];
    /** a point of this series is selected */
    readonly selected: boolean;
}

/** The state of a series (the enclosing `Chart.Series` call's, or the one given) and its props. */
export function useChartSeries(series?: SeriesView): {
    state: ChartSeriesState;
    props: Record<string, string>;
} {
    const view = useSeriesView(series);
    const selected = useModelValue((state) =>
        state.selection.some((point) => point.seriesId === view.seriesId),
    );
    return {
        state: {
            series: view,
            seriesId: view.seriesId,
            seriesIndex: view.index,
            kind: view.kind,
            selected,
        },
        props: dataAttributes({
            "series-id": view.seriesId,
            "series-index": view.index,
            kind: view.kind,
            selected,
        }),
    };
}
