import type { AxisView, HoverTarget, SeriesView } from "@fragiola/charts";
import type * as React from "react";
import { useEngineValue, useModelValue } from "../hooks/internal.ts";
import { type ChartFormat, useChartFormat } from "../hooks/use-chart-format.ts";
import { dataAttributes } from "../utils/use-render.ts";
import type { ChartTooltipState } from "./chart-tooltip.tsx";

/** A point's values as its series reads them: along the axis it is laid on, and measured. */
function valuesOf(point: HoverTarget, series: SeriesView | undefined) {
    const horizontal =
        series?.kind === "bar" && series.orientation === "horizontal";
    return {
        alongId: horizontal ? series?.yAxisId : series?.xAxisId,
        // a bar is its category's: the band of its index
        along: series?.kind === "bar" ? point.index : point.x,
        measuredId: horizontal ? series?.xAxisId : series?.yAxisId,
        measured: horizontal ? point.x : point.y,
    };
}

/**
 * @internal The content of a `Chart.Tooltip` with no children: structure, the series' ids and
 * the values the root's `format` writes. No word of the library's.
 */
export function ChartTooltipValues(props: {
    state: ChartTooltipState;
}): React.ReactElement {
    const { target, points } = props.state;
    const format = useChartFormat();
    const view = useEngineValue(["view"], (engine) => engine.get("view"));
    const axes = useModelValue((state) => state.axes);
    const write = (
        axisId: string | undefined,
        value: number,
        by: ChartFormat,
    ): string => {
        const axis: AxisView | undefined =
            axisId === undefined ? undefined : view.axisBy[axisId];
        if (!axis) return "";
        const categories = axes.find(
            (entry) => entry.id === axisId,
        )?.categories;
        return by.value(axis, value, categories ? { categories } : {});
    };
    const seriesOf = (point: HoverTarget) =>
        view.series.find((entry) => entry.seriesId === point.seriesId);
    const place = valuesOf(target, seriesOf(target));
    return (
        <>
            {format ? (
                <div data-charts-part="tooltip-title">
                    {write(place.alongId, place.along, format)}
                </div>
            ) : null}
            {points.map((point) => {
                const series = seriesOf(point);
                const values = valuesOf(point, series);
                return (
                    <div
                        key={point.seriesId}
                        {...dataAttributes({
                            "charts-part": "tooltip-item",
                            "series-id": point.seriesId,
                            "series-index": series?.index,
                            kind: series?.kind,
                            target: point.seriesId === target.seriesId,
                        })}
                    >
                        <span
                            data-charts-part="tooltip-marker"
                            aria-hidden="true"
                        />
                        <span data-charts-part="tooltip-label">
                            {point.seriesId}
                        </span>
                        {format ? (
                            <span data-charts-part="tooltip-value">
                                {write(
                                    values.measuredId,
                                    values.measured,
                                    format,
                                )}
                            </span>
                        ) : null}
                    </div>
                );
            })}
        </>
    );
}
