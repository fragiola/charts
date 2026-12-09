import type { ChartTypes, SeriesView } from "@fragiola/charts";
import type * as React from "react";
import {
    type ChartSeriesState,
    useChartSeries,
} from "../hooks/use-chart-series.ts";
import { type SvgPartProps, useRenderElement } from "../utils/use-render.ts";

export type ChartAreaProps<T extends ChartTypes = ChartTypes> = SvgPartProps<
    ChartSeriesState<T>,
    SVGPathElement,
    "d"
> & {
    /** the series (default: the enclosing `Chart.Series` call's) */
    series?: SeriesView<T>;
};

/**
 * `Chart.Area`: an area series' filled `path`, the downsampled line closed down to zero (a
 * stacked area: down to the layer below, `data-stacked`). Its outline is a `Chart.Line` beside
 * it in the same series, so the stroke follows the top edge only. Unstyled.
 */
export function ChartArea<T extends ChartTypes = ChartTypes>(
    props: ChartAreaProps<T>,
): React.ReactElement {
    const { series, ...rest } = props;
    const { state, props: own } = useChartSeries<T>(series);
    return useRenderElement("path", rest, {
        state,
        props: { ...own, "data-charts-part": "area", d: state.series.path },
    });
}
