import { Chart, type ChartDataRow } from "@fragiola/charts-react";
import { useId, useState } from "react";
import { Clickable } from "#/components/atoms/clickable";
import { SegmentedControl } from "#/components/ui/segmented-control";
import { format } from "../_kit/format";
import { styles } from "./styles";

const cells = (row: ChartDataRow) => (
    <>
        <td className={styles.cell}>{format.day(row.x)}</td>
        <td className={styles.numericCell}>{format.number(row.y)} °C</td>
    </>
);

/**
 * The same data as a table, for whoever reads a table better than a line. `Chart.DataTable`
 * renders only the rows in view and says the real size with `aria-rowcount`; the toggle, the
 * series picker, the caption, the column names and every cell's text are the app's.
 */
export function DataTable(props: {
    seriesIds: readonly string[];
    seriesName: (seriesId: string) => string;
}) {
    const [open, setOpen] = useState(false);
    const [seriesId, setSeriesId] = useState(props.seriesIds[0] ?? "");
    const captionId = useId();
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
                {open ? (
                    <SegmentedControl.Root
                        aria-label="Series in the table"
                        value={seriesId}
                        onValueChange={(value) => {
                            if (value) setSeriesId(String(value));
                        }}
                    >
                        {props.seriesIds.map((id) => (
                            <SegmentedControl.Item key={id} value={id}>
                                {props.seriesName(id)}
                            </SegmentedControl.Item>
                        ))}
                    </SegmentedControl.Root>
                ) : null}
            </div>
            {open ? (
                <>
                    <p id={captionId} className={styles.caption}>
                        {props.seriesName(seriesId)}, daily mean temperature,
                        every day of 2025
                    </p>
                    <Chart.DataTable
                        key={seriesId}
                        seriesId={seriesId}
                        rowHeight={28}
                        role="region"
                        tabIndex={0}
                        aria-labelledby={captionId}
                        data-testid="data-table"
                        className={styles.table}
                        header={
                            <>
                                <th scope="col">Day</th>
                                <th
                                    scope="col"
                                    className={styles.numericHeader}
                                >
                                    Mean temperature
                                </th>
                            </>
                        }
                    >
                        {cells}
                    </Chart.DataTable>
                </>
            ) : null}
        </>
    );
}
