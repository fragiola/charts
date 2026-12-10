"use client";

import {
    Chart,
    type ChartDocument,
    createChartData,
    rankColumns,
} from "@fragiola/charts-react";
import { chartFormat } from "@fragiola/charts-react/format";
import { useState } from "react";
import { styles } from "./styles";

// A bump chart: each city's rank among the five, year by year. `rankColumns` ranks the
// columns at each index (rank 1 the most visitors) and keeps the value each was ranked by in
// `fields.value`; the series are stored with both, so the tooltip writes the rank and, after it,
// the visitors (`data-field="value"`), and a data table would have them as a column. The rank
// axis is `reversed` (1 at the top), the lines `monotone`, with a point at each year.

const years = ["2019", "2020", "2021", "2022", "2023", "2024", "2025"];
/** overnight visitors, millions (illustrative) */
const visitors = {
    Barcelona: [9.5, 1.6, 2.6, 6.8, 8.6, 8.9, 8.8],
    Madrid: [7.6, 1.9, 2.9, 6.1, 8.1, 8.7, 9.0],
    Lisbon: [4.2, 2.1, 2.7, 3.9, 4.6, 5.1, 5.4],
    Seville: [3.1, 0.7, 1.5, 2.9, 3.6, 4.2, 4.5],
    Porto: [3.0, 0.9, 1.4, 3.2, 3.8, 4.0, 4.1],
};
const cities = Object.keys(visitors) as (keyof typeof visitors)[];

const document: ChartDocument = {
    version: 1,
    axes: [
        { id: "year", dimension: "x", scale: "band", categories: years },
        {
            id: "rank",
            dimension: "y",
            scale: "linear",
            reversed: true,
            extent: [0.5, 5.5],
            nice: false,
            tickCount: 5,
        },
    ],
    series: cities.map((id) => ({
        id,
        kind: "line" as const,
        xAxisId: "year",
        yAxisId: "rank",
        curve: "monotone" as const,
    })),
};

/** The store: each city's ranks as `y`, its visitors in `fields.value`. */
function rankedData() {
    const data = createChartData();
    const x = years.map((_, index) => index);
    const ranked = rankColumns(cities.map((city) => visitors[city]));
    cities.forEach((city, index) => {
        const column = ranked[index];
        if (column) data.set(city, { x, y: column.y, fields: column.fields });
    });
    return data;
}

const format = chartFormat({ locale: "en" });
/** room for the legend over the plot, and for the years and the ranks beside it */
const insets = { top: 40, bottom: 32, start: 32, end: 16 };

const drawSeries = () => (
    <>
        <Chart.Line />
        <Chart.Points />
    </>
);

export default function Bump() {
    const [data] = useState(rankedData);
    return (
        <figure className={styles.figure}>
            <figcaption className={styles.caption}>
                Rank of five cities by overnight visitors, 2019 to 2025
            </figcaption>
            <Chart.Root
                document={document}
                data={data}
                format={format}
                insets={insets}
                className={styles.root}
            >
                <Chart.Plot
                    aria-label="Rank of Barcelona, Madrid, Lisbon, Seville and Porto by overnight visitors, 2019 to 2025"
                    aria-roledescription="bump chart"
                    className={styles.plot}
                >
                    <Chart.Gridlines
                        axisId="rank"
                        lineClassName={styles.gridline}
                    />
                    <Chart.Series className={styles.series}>
                        {drawSeries}
                    </Chart.Series>
                    <Chart.Axis axisId="year" className={styles.axis} />
                    <Chart.Axis axisId="rank" className={styles.axis} />
                    <Chart.FocusIndicator
                        r={7}
                        className={styles.focusIndicator}
                    />
                </Chart.Plot>
                <Chart.Tooltip
                    data-testid="tooltip"
                    className={styles.tooltip}
                />
                <Chart.Legend
                    role="group"
                    aria-label="Cities"
                    className={styles.legend}
                />
            </Chart.Root>
        </figure>
    );
}
