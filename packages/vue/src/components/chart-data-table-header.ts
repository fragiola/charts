import {
    type ChartTypes,
    chartDataTable,
    type SortDirection,
} from "@fragiola/charts";
import { inject, provide } from "vue";
import { DataTableHeaderKey, DataTableKey } from "../composables/internal.ts";
import {
    type ChartComponent,
    definePrimitive,
    type PrimitiveProps,
    type SlotFunction,
} from "../utils/primitive.ts";
import {
    dataAttributes,
    type RenderSlot,
    renderElement,
} from "../utils/render.ts";

/** A column header's state. */
export interface ChartDataTableHeaderState<T extends ChartTypes = ChartTypes> {
    /** the series it heads; undefined: the x column */
    readonly seriesId: T["seriesId"] | undefined;
    /** the series' place among the chart's series, from 1 (`data-series-index`) */
    readonly seriesIndex: number | undefined;
    /**
     * the axis the column's values are on, when the table is in a chart: the x column's is the
     * axis the series are joined on (`data-axis-id`)
     */
    readonly axisId: T["axisId"] | undefined;
    /** how the table is sorted by this column; undefined: it is sorted by another */
    readonly sorted: SortDirection | undefined;
}

export interface ChartDataTableHeaderProps<T extends ChartTypes = ChartTypes>
    extends PrimitiveProps {
    /** the series this column holds; leave it out for the x column */
    seriesId?: T["seriesId"] | undefined;
}

export interface ChartDataTableHeaderSlots<T extends ChartTypes = ChartTypes>
    extends RenderSlot<ChartDataTableHeaderState<T>> {
    /** the app's column name, and a `Chart.DataTableSort` around it to sort by it */
    default?: SlotFunction<Record<never, never>>;
}

/**
 * `Chart.DataTableHeader`: a column header of `Chart.DataTable` (a `th` with `scope="col"`), in
 * its `#header` slot. It carries `aria-sort` and `data-sorted` while the table is sorted by its
 * column, `data-series-id` / `data-series-index` for a series' column, and `data-axis-id`.
 */
export const ChartDataTableHeader: ChartComponent<
    ChartDataTableHeaderProps,
    ChartDataTableHeaderSlots
> = definePrimitive<ChartDataTableHeaderProps, ChartDataTableHeaderSlots>(
    "DataTableHeader",
    ["seriesId", "as"],
    (props, { attrs, slots }) => {
        const table = inject(DataTableKey, null);
        if (!table) {
            throw new Error(
                "Chart.DataTableHeader must be inside the `header` of <Chart.DataTable>",
            );
        }
        provide(DataTableHeaderKey, () => props.seriesId);
        return () => {
            const { seriesId } = props;
            const { seriesIndex, axisId, sorted } = chartDataTable.header(
                table.columns(),
                table.sort(),
                seriesId,
            );
            return renderElement({
                tag: "th",
                as: props.as,
                attrs,
                render: slots.render,
                state: { seriesId, seriesIndex, axisId, sorted },
                props: {
                    ...dataAttributes({
                        "charts-part": "data-table-header",
                        "series-id": seriesId,
                        "series-index": seriesIndex,
                        "axis-id": axisId,
                        sorted,
                    }),
                    scope: "col",
                    ...(sorted ? { "aria-sort": sorted } : {}),
                },
                children: () => slots.default?.({}),
            });
        };
    },
);
