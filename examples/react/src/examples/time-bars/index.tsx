"use client";

import {
    Chart,
    type ChartDocument,
    createChartData,
} from "@fragiola/charts-react";
import { chartFormat } from "@fragiola/charts-react/format";
import { useState } from "react";
import { styles } from "./styles";

// Bars on a time axis: one bar per month, from the first of the month to the next first, so each
// bar is as wide as its month (February the narrowest). The axis says so (`barInterval: "month"`),
// in its zone (`timeZone`); a bar's place is its `x`, anywhere in its month. The padding between
// bars, a gap and stacking are the band axis' options (`bandPadding`, `barGap`, `barMode`).

const document: ChartDocument = {
    version: 1,
    timeZone: "UTC",
    axes: [
        {
            id: "month",
            dimension: "x",
            scale: "time",
            barInterval: "month",
        },
        { id: "rain", dimension: "y", scale: "linear", nice: true },
    ],
    series: [
        { id: "Rainfall", kind: "bar", xAxisId: "month", yAxisId: "rain" },
    ],
};

/** monthly rainfall, mm (illustrative) */
const rainfall = [98, 91, 62, 66, 41, 14, 4, 6, 31, 88, 121, 112];

/** The store: one bar per month, each at the first of its month. */
function monthlyData() {
    const data = createChartData();
    data.set("Rainfall", {
        x: rainfall.map((_, month) => Date.UTC(2025, month, 1)),
        y: rainfall,
    });
    return data;
}

const format = chartFormat({ locale: "en" });
/** room for the two lines of a time axis' labels under the plot, and for the values beside it */
const insets = { top: 16, bottom: 44, start: 40, end: 28 };

export default function TimeBars() {
    const [data] = useState(monthlyData);
    return (
        <figure className={styles.figure}>
            <figcaption className={styles.caption}>
                Monthly rainfall, 2025, mm
            </figcaption>
            <Chart.Root
                document={document}
                data={data}
                format={format}
                insets={insets}
                height={300}
                className={styles.root}
            >
                <Chart.Plot
                    aria-label="Monthly rainfall in 2025, twelve bars from January to December, each as wide as its month"
                    aria-roledescription="bar chart"
                    className={styles.plot}
                >
                    <Chart.Gridlines
                        axisId="rain"
                        lineClassName={styles.gridline}
                    />
                    <Chart.Series className={styles.series} />
                    <Chart.Axis axisId="month" className={styles.axis} />
                    <Chart.Axis axisId="rain" className={styles.axis} />
                    <Chart.FocusIndicator
                        r={6}
                        className={styles.focusIndicator}
                    />
                </Chart.Plot>
                <Chart.Tooltip
                    data-testid="tooltip"
                    className={styles.tooltip}
                />
            </Chart.Root>
        </figure>
    );
}
