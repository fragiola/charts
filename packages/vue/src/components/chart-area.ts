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

export interface ChartAreaProps<T extends ChartTypes = ChartTypes>
    extends PrimitiveProps {
    /** the series (default: the enclosing `Chart.Series` call's) */
    series?: SeriesView<T> | undefined;
}

export type ChartAreaSlots<T extends ChartTypes = ChartTypes> = RenderSlot<
    ChartSeriesState<T>
>;

/**
 * `Chart.Area`: an area series' filled `path`, the downsampled line closed down to zero (a
 * stacked area: down to the layer below, `data-stacked`). Its outline is a `Chart.Line` beside
 * it in the same series. Unstyled.
 */
export const ChartArea: ChartComponent<ChartAreaProps, ChartAreaSlots> =
    definePrimitive<ChartAreaProps, ChartAreaSlots>(
        "Area",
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
                        "data-charts-part": "area",
                        d: state.value.series.path,
                    },
                });
        },
    );
