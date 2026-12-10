import {
    type ChartTypes,
    chartDataTable,
    type SortDirection,
} from "@fragiola/charts";
import * as React from "react";
import { DataTableContext, DataTableHeaderContext } from "../hooks/internal.ts";
import {
    dataAttributes,
    type HtmlPartProps,
    useRenderElement,
} from "../utils/use-render.ts";

/** A column header's state. */
export interface ChartDataTableHeaderState<T extends ChartTypes = ChartTypes> {
    /** the series it heads; undefined: the x column */
    readonly seriesId: T["seriesId"] | undefined;
    /** the series' field its column holds (`"base"`, `data-field`); undefined: its values */
    readonly field: string | undefined;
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

export type ChartDataTableHeaderProps<T extends ChartTypes = ChartTypes> =
    HtmlPartProps<ChartDataTableHeaderState<T>, HTMLTableCellElement> & {
        /** the series this column holds; leave it out for the x column */
        seriesId?: T["seriesId"];
        /** the series' field this column holds (`"base"`); leave it out for its values */
        field?: string;
        /** the app's column name, and a `Chart.DataTableSort` around it to sort by it */
        children?: React.ReactNode;
    };

/**
 * `Chart.DataTableHeader`: a column header of `Chart.DataTable` (a `th` with `scope="col"`), in
 * its `header`. It carries `aria-sort` and `data-sorted` while the table is sorted by its
 * column, `data-series-id` / `data-series-index` for a series' column, `data-field` for the
 * column of one of its fields (`"base"`), and `data-axis-id`.
 */
export function ChartDataTableHeader<T extends ChartTypes = ChartTypes>(
    props: ChartDataTableHeaderProps<T>,
): React.ReactElement {
    const { seriesId, field, children, ...rest } =
        props as unknown as ChartDataTableHeaderProps;
    const table = React.useContext(DataTableContext);
    if (!table) {
        throw new Error(
            "Chart.DataTableHeader must be inside the `header` of <Chart.DataTable>",
        );
    }
    const { seriesIndex, axisId, sorted } = chartDataTable.header(
        table.columns,
        table.sort,
        seriesId,
        field,
    );
    const header = React.useMemo(
        () => ({ seriesId, field }),
        [seriesId, field],
    );
    return useRenderElement("th", rest, {
        state: { seriesId, field, seriesIndex, axisId, sorted },
        props: {
            ...dataAttributes({
                "charts-part": "data-table-header",
                "series-id": seriesId,
                field,
                "series-index": seriesIndex,
                "axis-id": axisId,
                sorted,
            }),
            scope: "col",
            ...(sorted ? { "aria-sort": sorted } : {}),
            children: (
                <DataTableHeaderContext.Provider value={header}>
                    {children}
                </DataTableHeaderContext.Provider>
            ),
        },
    });
}
