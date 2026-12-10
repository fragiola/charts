import { axisValueText, type HoverTarget, pointValues } from "@fragiola/charts";
import type * as React from "react";
import { useEngineValue, useModelValue } from "../hooks/internal.ts";
import { type ChartFormat, useChartFormat } from "../hooks/use-chart-format.ts";
import { dataAttributes } from "../utils/use-render.ts";
import type { ChartTooltipState } from "./chart-tooltip.tsx";

/**
 * @internal The content of a `Chart.Tooltip` with no children: structure, the series' ids and
 * the values the root's `format` writes (a range's `base` in a second `tooltip-value`, with
 * `data-field`). No word of the library's.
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
    ): string => axisValueText(by, view.axisBy, axes, axisId, value);
    const seriesOf = (point: HoverTarget) =>
        view.series.find((entry) => entry.seriesId === point.seriesId);
    const place = pointValues(target, seriesOf(target));
    return (
        <>
            {format ? (
                <div data-charts-part="tooltip-title">
                    {write(place.alongAxisId, place.along, format)}
                </div>
            ) : null}
            {points.map((point) => {
                const series = seriesOf(point);
                const values = pointValues(point, series);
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
                                    values.valueAxisId,
                                    values.value,
                                    format,
                                )}
                            </span>
                        ) : null}
                        {format
                            ? values.fields.map((field) => (
                                  <span
                                      key={field.field}
                                      data-charts-part="tooltip-value"
                                      data-field={field.field}
                                  >
                                      {write(field.axisId, field.value, format)}
                                  </span>
                              ))
                            : null}
                    </div>
                );
            })}
        </>
    );
}
