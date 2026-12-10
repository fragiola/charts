import { axisValueText, type HoverTarget, pointValues } from "@fragiola/charts";
import { defineComponent, h, type PropType } from "vue";
import { useEngineValue, useModelValue } from "../composables/internal.ts";
import {
    type ChartFormat,
    useChartFormat,
} from "../composables/use-chart-format.ts";
import { dataAttributes } from "../utils/render.ts";
import type { ChartTooltipState } from "./chart-tooltip.ts";

/**
 * @internal The content of a `Chart.Tooltip` with no slot: structure, the series' ids and the
 * values the root's `format` writes (a range's `base` in a second `tooltip-value`, with
 * `data-field`). No word of the library's.
 */
export const ChartTooltipValues = defineComponent({
    name: "ChartTooltipValues",
    props: {
        state: { type: Object as PropType<ChartTooltipState>, required: true },
    },
    setup(props) {
        const format = useChartFormat();
        const view = useEngineValue(["view"], (engine) => engine.get("view"));
        const axes = useModelValue((state) => state.axes);
        const write = (
            axisId: string | undefined,
            value: number,
            by: ChartFormat,
        ): string =>
            axisValueText(by, view.value.axisBy, axes.value, axisId, value);
        const seriesOf = (point: HoverTarget) =>
            view.value.series.find(
                (entry) => entry.seriesId === point.seriesId,
            );
        return () => {
            const { target, points } = props.state;
            const by = format.value;
            const place = pointValues(target, seriesOf(target));
            return [
                by
                    ? h(
                          "div",
                          { "data-charts-part": "tooltip-title" },
                          write(place.alongAxisId, place.along, by),
                      )
                    : null,
                ...points.map((point) => {
                    const series = seriesOf(point);
                    const values = pointValues(point, series);
                    return h(
                        "div",
                        {
                            key: point.seriesId,
                            ...dataAttributes({
                                "charts-part": "tooltip-item",
                                "series-id": point.seriesId,
                                "series-index": series?.index,
                                kind: series?.kind,
                                target: point.seriesId === target.seriesId,
                            }),
                        },
                        [
                            h("span", {
                                "data-charts-part": "tooltip-marker",
                                "aria-hidden": "true",
                            }),
                            h(
                                "span",
                                { "data-charts-part": "tooltip-label" },
                                point.seriesId,
                            ),
                            by
                                ? h(
                                      "span",
                                      { "data-charts-part": "tooltip-value" },
                                      write(
                                          values.valueAxisId,
                                          values.value,
                                          by,
                                      ),
                                  )
                                : null,
                            ...(by
                                ? values.fields.map((field) =>
                                      h(
                                          "span",
                                          {
                                              key: field.field,
                                              "data-charts-part":
                                                  "tooltip-value",
                                              "data-field": field.field,
                                          },
                                          write(field.axisId, field.value, by),
                                      ),
                                  )
                                : []),
                        ],
                    );
                }),
            ];
        };
    },
});
