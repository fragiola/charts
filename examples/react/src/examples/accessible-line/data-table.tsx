import { Chart, type ChartDataTableRow } from "@fragiola/charts-react";
import { useState } from "react";
import { Clickable } from "#/components/atoms/clickable";
import { format } from "../_kit/format";
import { styles } from "./styles";

/** A row is one day: its header, then each city's value on that day. */
const cells = (row: ChartDataTableRow) => (
    <>
        <th scope="row" className={styles.rowHeader}>
            {format.day(row.key)}
        </th>
        {row.cells.map((cell) => (
            <td key={cell.seriesId} className={styles.numericCell}>
                {cell.index === undefined
                    ? ""
                    : `${format.number(cell.value)} °C`}
            </td>
        ))}
    </>
);

/** The app's arrow on the sorted column; the order itself is the header's `aria-sort`. */
function SortArrow() {
    return (
        <>
            <span aria-hidden="true" className={styles.sortAscending}>
                ↑
            </span>
            <span aria-hidden="true" className={styles.sortDescending}>
                ↓
            </span>
        </>
    );
}

/**
 * The same data as a table, for whoever reads a table better than a line. `Chart.DataTable`
 * joins the series on their day (a row per day, a column per city), sorts by any column,
 * renders only the rows in view and says the real size with `aria-rowcount`. The toggle, the
 * caption, the column names and every cell's text are the app's.
 */
export function DataTable(props: {
    seriesIds: readonly string[];
    seriesName: (seriesId: string) => string;
}) {
    const [open, setOpen] = useState(false);
    return (
        <>
            <div className={styles.tableBar}>
                <Clickable.Button
                    variant="outline"
                    size="sm"
                    aria-expanded={open}
                    onClick={() => setOpen(!open)}
                >
                    {open ? "Hide data table" : "Show data table"}
                </Clickable.Button>
            </div>
            {open ? (
                <Chart.DataTable
                    seriesIds={props.seriesIds}
                    rowHeight={28}
                    caption="Daily mean temperature in Lisbon and Porto, every day of 2025"
                    data-testid="data-table"
                    className={styles.table}
                    header={
                        <>
                            <Chart.DataTableHeader>
                                <Chart.DataTableSort className={styles.sort}>
                                    Day
                                    <SortArrow />
                                </Chart.DataTableSort>
                            </Chart.DataTableHeader>
                            {props.seriesIds.map((id) => (
                                <Chart.DataTableHeader
                                    key={id}
                                    seriesId={id}
                                    className={styles.numericHeader}
                                >
                                    <Chart.DataTableSort
                                        className={styles.sort}
                                    >
                                        {props.seriesName(id)}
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
        </>
    );
}
