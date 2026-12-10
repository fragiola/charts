// The contexts of `Chart.DataTable` and its header cells (`setContext` / `getContext` with symbol
// keys, values of getters), as `utils/context.ts`'s: what `Chart.DataTableHeader` and
// `Chart.DataTableSort` read of the table they are in.
import type { ChartTableColumn, ChartTableSort } from "@fragiola/charts";
import { getContext, hasContext, setContext } from "svelte";

/** @internal What a data table gives its header cells: reactive getters. */
export interface DataTableContextValue {
    /** the sort the rows follow */
    readonly sort: ChartTableSort;
    /** asks for another sort (a sort button was pressed) */
    readonly setSort: (sort: ChartTableSort) => void;
    /** the table's columns */
    readonly columns: readonly ChartTableColumn[];
}

/** @internal What a column header gives its sort button: the column it heads (getters). */
export interface DataTableHeaderContextValue {
    /** undefined: the x column */
    readonly seriesId: string | undefined;
    /** the series' field its column holds; undefined: its values */
    readonly field: string | undefined;
}

const TABLE = Symbol("ChartDataTable");
const HEADER = Symbol("ChartDataTableHeader");

export function setDataTableContext(value: DataTableContextValue): void {
    setContext(TABLE, value);
}

/** The enclosing `Chart.DataTable`'s, or none. */
export function findDataTableContext(): DataTableContextValue | undefined {
    return hasContext(TABLE)
        ? getContext<DataTableContextValue>(TABLE)
        : undefined;
}

export function setDataTableHeaderContext(
    value: DataTableHeaderContextValue,
): void {
    setContext(HEADER, value);
}

/** The enclosing `Chart.DataTableHeader`'s, or none. */
export function findDataTableHeaderContext():
    | DataTableHeaderContextValue
    | undefined {
    return hasContext(HEADER)
        ? getContext<DataTableHeaderContextValue>(HEADER)
        : undefined;
}
