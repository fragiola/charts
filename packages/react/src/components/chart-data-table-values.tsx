import type { AxisView } from "@fragiola/charts";
import * as React from "react";
import type { ChartContextValue, DataTableColumn } from "../hooks/internal.ts";
import { type ChartFormat, useChartFormat } from "../hooks/use-chart-format.ts";
import { dataAttributes } from "../utils/use-render.ts";
import type { ChartDataTableRow } from "./chart-data-table.tsx";

const noSubscription = () => () => {};

/**
 * @internal The cells of a `Chart.DataTable` row with no children: a row header with the row's key
 * and a cell per series, written by the root's `format`. Structure and `Intl` values, no word of
 * the library's; no text at all without a format, or beside a chart.
 */
export function ChartDataTableValues(props: {
    row: ChartDataTableRow;
    columns: readonly DataTableColumn[];
    chart: ChartContextValue | null;
}): React.ReactElement {
    const { row, columns, chart } = props;
    const format = useChartFormat();
    const engine = format ? chart?.engine : undefined;
    // the axes are read only when there is something to write with them
    const subscribe = React.useCallback(
        (notify: () => void) =>
            engine
                ? engine.subscribe((change) => {
                      if (change === "view") notify();
                  })
                : noSubscription(),
        [engine],
    );
    const readAxes = () => engine?.get("view").axisBy;
    const axisBy = React.useSyncExternalStore(subscribe, readAxes, readAxes);
    const descriptors = chart?.model.get("chart-state").axes;
    const write = (
        axisId: string | undefined,
        value: number,
        by: ChartFormat | undefined,
    ): string => {
        const axis: AxisView | undefined =
            axisId === undefined ? undefined : axisBy?.[axisId];
        if (!axis || !by) return "";
        const categories = descriptors?.find(
            (entry) => entry.id === axisId,
        )?.categories;
        return by.value(axis, value, categories ? { categories } : {});
    };
    return (
        <>
            <th scope="row" data-charts-part="data-table-row-header">
                {write(columns[0]?.alongAxisId, row.key, format)}
            </th>
            {row.cells.map((cell, column) => (
                <td
                    key={cell.seriesId}
                    {...dataAttributes({
                        "charts-part": "data-table-cell",
                        "series-id": cell.seriesId,
                        "series-index": columns[column]?.seriesIndex,
                        index: cell.index,
                        empty: cell.index === undefined,
                    })}
                >
                    {write(columns[column]?.valueAxisId, cell.value, format)}
                </td>
            ))}
        </>
    );
}
