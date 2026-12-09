import type { ChartTypes, SeriesView } from "@fragiola/charts";
import {
    type ChartSeriesState,
    useChartSeries,
} from "../composables/use-chart-series.ts";
import {
    type ChartComponent,
    definePrimitive,
    type PrimitiveProps,
} from "../utils/primitive.ts";
import { type RenderSlot, renderElement } from "../utils/render.ts";

export interface ChartLineProps<T extends ChartTypes = ChartTypes>
    extends PrimitiveProps {
    /** the series (default: the enclosing `Chart.Series` call's) */
    series?: SeriesView<T> | undefined;
}

export type ChartLineSlots<T extends ChartTypes = ChartTypes> = RenderSlot<
    ChartSeriesState<T>
>;

/**
 * `Chart.Line`: the `path` of a series' line (an area's top edge), downsampled, along the
 * series' curve (`data-curve`). It has no stroke until the app gives one, and it is never
 * filled: `fill="none"` is a presentation attribute, which any CSS rule overrides.
 */
export const ChartLine: ChartComponent<ChartLineProps, ChartLineSlots> =
    definePrimitive<ChartLineProps, ChartLineSlots>(
        "Line",
        ["series", "as"],
        (props, { attrs, slots }) => {
            const { state, props: own } = useChartSeries(() => props.series);
            return () =>
                renderElement({
                    tag: "path",
                    as: props.as,
                    attrs,
                    render: slots.render,
                    state: state.value,
                    props: {
                        ...own.value,
                        "data-charts-part": "line",
                        d: state.value.series.line,
                        fill: "none",
                    },
                });
        },
    );
