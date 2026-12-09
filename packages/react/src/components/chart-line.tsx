import type { ChartTypes, SeriesView } from "@fragiola/charts";
import type * as React from "react";
import {
    type ChartSeriesState,
    useChartSeries,
} from "../hooks/use-chart-series.ts";
import { type SvgPartProps, useRenderElement } from "../utils/use-render.ts";

export type ChartLineProps<T extends ChartTypes = ChartTypes> = SvgPartProps<
    ChartSeriesState<T>,
    SVGPathElement,
    "d"
> & {
    /** the series (default: the enclosing `Chart.Series` call's) */
    series?: SeriesView<T>;
};

/**
 * `Chart.Line`: the `path` of a series' line (an area's top edge), downsampled, along the
 * series' curve (`data-curve`). It has no stroke until the app gives one, and it is never
 * filled: `fill="none"` is an SVG presentation attribute, the weakest declaration there is, so
 * any CSS rule (a class, a `fill-*` utility) overrides it.
 */
export function ChartLine<T extends ChartTypes = ChartTypes>(
    props: ChartLineProps<T>,
): React.ReactElement {
    const { series, ...rest } = props;
    const { state, props: own } = useChartSeries<T>(series);
    return useRenderElement("path", rest, {
        state,
        props: {
            ...own,
            "data-charts-part": "line",
            d: state.series.line,
            fill: "none",
        },
    });
}
