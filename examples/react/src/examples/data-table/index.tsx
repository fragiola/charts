"use client";

import {
    Chart,
    type ChartAxisState,
    type ChartDataTableRow,
    type ChartDocument,
    type ChartPointDatum,
    type ChartTableSort,
    type SeriesDescriptor,
    type Tick,
} from "@fragiola/charts-react";
import { useState } from "react";
import { Clickable } from "#/components/atoms/clickable";
import { demo, STATION_IDS } from "../_kit/data";
import { format } from "../_kit/format";
import { styles } from "./styles";

// The chart's data as a table, for whoever reads a table better than a line. `Chart.DataTable`
// joins the series on x: three stations that report on different weeks still make one table, a
// row per week and a column per station, with an empty cell where a station has no reading. It
// sorts by any column (rows with nothing in that column come last, both ways), renders only the
// rows in view and says the real size with `aria-rowcount`. The order is the app's state here
// (`sort` and `onSortChange`), so a button of its own can ask for the wettest weeks. The table
// is a native `table`; its caption, column names and cells are this file's.

const NAMES: Record<string, string> = {
    coast: "Coast",
    valley: "Valley",
    peak: "Peak",
};
const nameOf = (seriesId: string) => NAMES[seriesId] ?? seriesId;

const DOCUMENT: ChartDocument = {
    version: 1,
    axes: [
        { id: "week", dimension: "x", scale: "time", timeZone: "UTC" },
        { id: "rain", dimension: "y", scale: "linear", nice: true },
    ],
    series: STATION_IDS.map((id) => ({
        id,
        kind: "line" as const,
        xAxisId: "week",
        yAxisId: "rain",
    })),
};

const INSETS = { top: 40, bottom: 32, start: 48, end: 16 };

const BY_WEEK: ChartTableSort = { direction: "ascending" };
const WETTEST_ON_THE_COAST: ChartTableSort = {
    seriesId: "coast",
    direction: "descending",
};

// each reading is a point of its own: the lines only join them
const drawPoint = (point: ChartPointDatum) => (
    <Chart.Point point={point} className={styles.point} />
);
const drawSeries = () => (
    <>
        <Chart.Line className={styles.line} />
        <Chart.Points>{drawPoint}</Chart.Points>
    </>
);

const weekTick = (tick: Tick, axis: ChartAxisState) => (
    <Chart.AxisTick tick={tick}>
        <line y2={5} className={styles.tickMark} />
        <text y={20} textAnchor="middle" className={styles.tickLabel}>
            {format.tick(tick.value, axis.interval)}
        </text>
    </Chart.AxisTick>
);

const rainTick = (tick: Tick) => (
    <Chart.AxisTick tick={tick}>
        <text x={-8} dy="0.32em" textAnchor="end" className={styles.tickLabel}>
            {format.number(tick.value)}
        </text>
    </Chart.AxisTick>
);

const legendItem = (series: SeriesDescriptor) => (
    <Chart.LegendItem seriesId={series.id} className={styles.legendItem}>
        <span aria-hidden="true" className={styles.swatch(series.id)} />
        {nameOf(series.id)}
    </Chart.LegendItem>
);

/**
 * A row is one week: its header, then each station's reading. A station with no point that week
 * has no `index`; a lost reading is a point whose value is not a number. The two are told apart
 * in words, not left as two kinds of blank.
 */
const cells = (row: ChartDataTableRow) => (
    <>
        <th scope="row" className={styles.rowHeader}>
            {format.day(row.key)}
        </th>
        {row.cells.map((cell) => (
            <td key={cell.seriesId} className={styles.numericCell}>
                {cell.index === undefined ? (
                    <span className={styles.missing}>no report</span>
                ) : Number.isNaN(cell.value) ? (
                    <span className={styles.missing}>lost</span>
                ) : (
                    format.number(cell.value)
                )}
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

export default function DataTable() {
    const [data] = useState(demo.stations);
    const [sort, setSort] = useState<ChartTableSort>(BY_WEEK);
    return (
        <Chart.Root
            document={DOCUMENT}
            data={data}
            insets={INSETS}
            className={styles.root}
        >
            <div data-testid="chart" className={styles.frame}>
                <Chart.Plot
                    aria-label="Weekly rainfall at the Coast, Valley and Peak stations, January to June 2025"
                    aria-roledescription="line chart"
                    className={styles.plot}
                >
                    <Chart.Gridlines
                        axisId="rain"
                        lineClassName={styles.gridline}
                    />
                    <Chart.Series itemClassName={styles.series}>
                        {drawSeries}
                    </Chart.Series>
                    <Chart.Axis axisId="week">
                        <Chart.AxisTicks>{weekTick}</Chart.AxisTicks>
                    </Chart.Axis>
                    <Chart.Axis axisId="rain">
                        <Chart.AxisTicks>{rainTick}</Chart.AxisTicks>
                    </Chart.Axis>
                    <Chart.FocusIndicator
                        r={7}
                        className={styles.focusIndicator}
                    />
                </Chart.Plot>
                <Chart.Legend
                    role="group"
                    aria-label="Stations"
                    className={styles.legend}
                >
                    {legendItem}
                </Chart.Legend>
            </div>
            <div className={styles.bar}>
                <Clickable.Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSort(WETTEST_ON_THE_COAST)}
                >
                    Wettest weeks on the coast
                </Clickable.Button>
                <Clickable.Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSort(BY_WEEK)}
                >
                    In date order
                </Clickable.Button>
            </div>
            <Chart.DataTable
                seriesIds={STATION_IDS}
                rowHeight={28}
                sort={sort}
                onSortChange={setSort}
                caption="Rainfall per week at three stations, January to June 2025, in millimetres"
                data-testid="data-table"
                className={styles.table}
                header={
                    <>
                        <Chart.DataTableHeader>
                            <Chart.DataTableSort className={styles.sort}>
                                Week of
                                <SortArrow />
                            </Chart.DataTableSort>
                        </Chart.DataTableHeader>
                        {STATION_IDS.map((id) => (
                            <Chart.DataTableHeader
                                key={id}
                                seriesId={id}
                                className={styles.numericHeader}
                            >
                                <Chart.DataTableSort className={styles.sort}>
                                    {nameOf(id)}
                                    <SortArrow />
                                </Chart.DataTableSort>
                            </Chart.DataTableHeader>
                        ))}
                    </>
                }
            >
                {cells}
            </Chart.DataTable>
        </Chart.Root>
    );
}
