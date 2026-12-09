import {
    type ChartTypes,
    chartDataTable,
    type SortDirection,
} from "@fragiola/charts";
import { inject } from "vue";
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

/** A sort button's state. */
export interface ChartDataTableSortState<T extends ChartTypes = ChartTypes> {
    /** the series whose column it sorts; undefined: the x column */
    readonly seriesId: T["seriesId"] | undefined;
    /** how the table is sorted by its column; undefined: it is sorted by another */
    readonly sorted: SortDirection | undefined;
}

export type ChartDataTableSortProps = PrimitiveProps;

export interface ChartDataTableSortSlots<T extends ChartTypes = ChartTypes>
    extends RenderSlot<ChartDataTableSortState<T>> {
    /** the app's column name (the button's accessible name) */
    default?: SlotFunction<Record<never, never>>;
}

/**
 * `Chart.DataTableSort`: the `button` in a `Chart.DataTableHeader` that sorts the table by that
 * column: ascending, then descending on the next press. The header says the order
 * (`aria-sort`); the button carries `data-sorted` for the app's arrow.
 */
export const ChartDataTableSort: ChartComponent<
    ChartDataTableSortProps,
    ChartDataTableSortSlots
> = definePrimitive<ChartDataTableSortProps, ChartDataTableSortSlots>(
    "DataTableSort",
    ["as"],
    (props, { attrs, slots }) => {
        const table = inject(DataTableKey, null);
        const header = inject(DataTableHeaderKey, null);
        if (!table || !header) {
            throw new Error(
                "Chart.DataTableSort must be inside <Chart.DataTableHeader>",
            );
        }
        const onClick = () => {
            table.setSort(chartDataTable.nextSort(table.sort(), header()));
        };
        return () => {
            const seriesId = header();
            const sort = table.sort();
            const sorted =
                sort.seriesId === seriesId ? sort.direction : undefined;
            return renderElement({
                tag: "button",
                as: props.as,
                attrs,
                render: slots.render,
                state: { seriesId, sorted },
                props: {
                    ...dataAttributes({
                        "charts-part": "data-table-sort",
                        "series-id": seriesId,
                        sorted,
                    }),
                    type: "button",
                    onClick,
                },
                children: () => slots.default?.({}),
            });
        };
    },
);
