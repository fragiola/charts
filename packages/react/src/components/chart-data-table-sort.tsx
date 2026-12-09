import type { ChartTypes, SortDirection } from "@fragiola/charts";
import * as React from "react";
import { DataTableContext, DataTableHeaderContext } from "../hooks/internal.ts";
import {
    dataAttributes,
    type HtmlPartProps,
    useRenderElement,
} from "../utils/use-render.ts";

/** A sort button's state. */
export interface ChartDataTableSortState<T extends ChartTypes = ChartTypes> {
    /** the series whose column it sorts; undefined: the x column */
    readonly seriesId: T["seriesId"] | undefined;
    /** how the table is sorted by its column; undefined: it is sorted by another */
    readonly sorted: SortDirection | undefined;
}

export type ChartDataTableSortProps<T extends ChartTypes = ChartTypes> =
    HtmlPartProps<ChartDataTableSortState<T>, HTMLButtonElement> & {
        /** the app's column name (the button's accessible name) */
        children?: React.ReactNode;
    };

/**
 * `Chart.DataTableSort`: the `button` in a `Chart.DataTableHeader` that sorts the table by that
 * column: ascending, then descending on the next press. The header says the order
 * (`aria-sort`); the button carries `data-sorted` for the app's arrow.
 */
export function ChartDataTableSort<T extends ChartTypes = ChartTypes>(
    props: ChartDataTableSortProps<T>,
): React.ReactElement {
    const { children, ...rest } = props as unknown as ChartDataTableSortProps;
    const table = React.useContext(DataTableContext);
    const header = React.useContext(DataTableHeaderContext);
    if (!table || !header) {
        throw new Error(
            "Chart.DataTableSort must be inside <Chart.DataTableHeader>",
        );
    }
    const { seriesId } = header;
    const sorted =
        table.sort.seriesId === seriesId ? table.sort.direction : undefined;
    const { setSort } = table;
    const onClick = React.useCallback(() => {
        setSort({
            ...(seriesId !== undefined ? { seriesId } : {}),
            direction: sorted === "ascending" ? "descending" : "ascending",
        });
    }, [setSort, seriesId, sorted]);
    return useRenderElement("button", rest, {
        state: { seriesId, sorted },
        props: {
            ...dataAttributes({
                "charts-part": "data-table-sort",
                "series-id": seriesId,
                sorted,
            }),
            type: "button",
            onClick,
            children,
        },
    });
}
