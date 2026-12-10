import type {
    BarOrientation,
    ChartTypes,
    Curve,
    SeriesView,
} from "@fragiola/charts";
import * as React from "react";
import { dataAttributes } from "../utils/use-render.ts";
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

/** The state of a series (the enclosing `Chart.Series` call's, or the one given) and its props. */
export function useChartSeries<T extends ChartTypes = ChartTypes>(
    series?: SeriesView<T>,
): {
    state: ChartSeriesState<T>;
    props: Record<string, string>;
} {
    const view = useSeriesView(
        series as SeriesView | undefined,
    ) as SeriesView<T>;
    const selected = useModelValue((state) =>
        state.selection.some((point) => point.seriesId === view.seriesId),
    );
    return React.useMemo(() => {
        const stacked = view.stack !== undefined;
        // a bar and a rule stand one way, and so does a line or an area that runs along y; a line
        // and an area follow a curve
        const stands =
            view.kind === "bar" ||
            view.kind === "rule" ||
            view.orientation === "horizontal";
        const traced = view.kind === "line" || view.kind === "area";
        return {
            state: {
                series: view,
                seriesId: view.seriesId,
                seriesIndex: view.index,
                kind: view.kind,
                curve: view.curve,
                stacked,
                orientation: view.orientation,
                selected,
            },
            props: dataAttributes({
                "series-id": view.seriesId,
                "series-index": view.index,
                kind: view.kind,
                curve: traced ? view.curve : undefined,
                orientation: stands ? view.orientation : undefined,
                stacked,
                selected,
            }),
        };
    }, [view, selected]);
}
