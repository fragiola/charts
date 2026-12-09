// The data table alternative: a toggle and `Chart.DataTable` with the app's caption, column
// names and formatted values. Every series is a column of one table, joined on x, and every
// column sorts; a chart whose series share no x (clusters of a scatter) shows one series at a
// time instead (`perSeries`). Only the rows in view are rendered, whatever the size.
import {
    Chart,
    type ChartData,
    type ChartDataTableRow,
} from "@fragiola/charts-react";
import { useId, useMemo, useState } from "react";

const SORT =
    "group inline-flex items-center gap-1 rounded px-1 hover:bg-soft focus-visible:outline-2 focus-visible:outline-ring";

/** The app's arrow for the sorted column; the order itself is the header's `aria-sort`. */
function SortArrow() {
    return (
        <>
            <span
                aria-hidden
                className="hidden group-data-[sorted=ascending]:inline"
            >
                ↑
            </span>
            <span
                aria-hidden
                className="hidden group-data-[sorted=descending]:inline"
            >
                ↓
            </span>
        </>
    );
}

export function DataTablePanel(props: {
    /** the store, when the panel sits beside the chart rather than inside its root */
    data?: ChartData;
    seriesIds: readonly string[];
    seriesName: (seriesId: string) => string;
    xLabel: string;
    yLabel: string;
    x: (value: number) => string;
    y: (value: number) => string;
    /** one series at a time, chosen in a picker: for series that share no x */
    perSeries?: boolean;
}) {
    const { seriesIds, seriesName, perSeries = false } = props;
    const [open, setOpen] = useState(false);
    const [picked, setPicked] = useState(seriesIds[0] ?? "");
    const pickerId = useId();
    const shown = useMemo(
        () => (perSeries ? [picked] : seriesIds),
        [perSeries, picked, seriesIds],
    );
    const cells = (row: ChartDataTableRow) => (
        <>
            <th
                scope="row"
                className="px-2 text-start font-normal tabular-nums"
            >
                {props.x(row.key)}
            </th>
            {row.cells.map((cell) => (
                <td key={cell.seriesId} className="px-2 text-end tabular-nums">
                    {cell.index === undefined ? "" : props.y(cell.value)}
                </td>
            ))}
        </>
    );
    return (
        <div className="flex flex-col gap-2">
            <div className="flex items-center gap-3 text-sm">
                <button
                    type="button"
                    data-testid="toggle-table"
                    aria-expanded={open}
                    onClick={() => setOpen(!open)}
                    className="rounded border border-line px-2 py-1 hover:bg-soft"
                >
                    {open ? "Hide data table" : "Show data table"}
                </button>
                {open && perSeries ? (
                    <label htmlFor={pickerId} className="flex gap-2">
                        Series
                        <select
                            id={pickerId}
                            value={picked}
                            onChange={(event) => setPicked(event.target.value)}
                            className="rounded border border-line bg-base"
                        >
                            {seriesIds.map((id) => (
                                <option key={id} value={id}>
                                    {seriesName(id)}
                                </option>
                            ))}
                        </select>
                    </label>
                ) : null}
            </div>
            {open ? (
                <Chart.DataTable
                    key={shown.join()}
                    seriesIds={shown}
                    data={props.data}
                    rowHeight={24}
                    data-testid="data-table"
                    caption={`${shown.map(seriesName).join(", ")}: ${props.yLabel.toLowerCase()} by ${props.xLabel.toLowerCase()}, every point`}
                    className="h-60 rounded-lg border border-line text-sm focus-visible:outline-2 focus-visible:outline-ring [&_caption]:px-2 [&_caption]:py-1 [&_caption]:text-start [&_caption]:text-muted [&_table]:w-full [&_thead_th]:sticky [&_thead_th]:top-0 [&_thead_th]:bg-base [&_thead_th]:px-1"
                    header={
                        <>
                            <Chart.DataTableHeader className="text-start">
                                <Chart.DataTableSort className={SORT}>
                                    {props.xLabel}
                                    <SortArrow />
                                </Chart.DataTableSort>
                            </Chart.DataTableHeader>
                            {shown.map((id) => (
                                <Chart.DataTableHeader
                                    key={id}
                                    seriesId={id}
                                    className="text-end"
                                >
                                    <Chart.DataTableSort className={SORT}>
                                        {perSeries
                                            ? props.yLabel
                                            : seriesName(id)}
                                        <SortArrow />
                                    </Chart.DataTableSort>
                                </Chart.DataTableHeader>
                            ))}
                        </>
                    }
                >
                    {cells}
                </Chart.DataTable>
            ) : null}
        </div>
    );
}
