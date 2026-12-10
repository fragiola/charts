// What a `[chartDataTable]` gives the headers and sort buttons inside it (packages/react's
// `DataTableContext` and `DataTableHeaderContext`): the sort the rows follow, how to ask for
// another, the table's columns, and the series a header heads.
import { InjectionToken, type Signal } from "@angular/core";
import type { ChartTableColumn, ChartTableSort } from "@fragiola/charts";

/** @internal The data table a header or a sort button is in. */
export interface DataTableContext {
    readonly sort: Signal<ChartTableSort>;
    readonly setSort: (sort: ChartTableSort) => void;
    readonly columns: Signal<readonly ChartTableColumn[]>;
}

/** @internal The enclosing `[chartDataTable]`. */
export const CHART_DATA_TABLE = new InjectionToken<DataTableContext>(
    "ChartDataTable",
);

/**
 * @internal The column the enclosing `[chartDataTableHeader]` heads: its series (`undefined` for
 * the x column) and its field (`undefined` for the series' values).
 */
export const CHART_DATA_TABLE_HEADER = new InjectionToken<
    Signal<{
        readonly seriesId: string | undefined;
        readonly field: string | undefined;
    }>
>("ChartDataTableHeader");
