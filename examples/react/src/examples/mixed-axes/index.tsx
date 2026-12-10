"use client";

import { Chart } from "@fragiola/charts-react";
import { chartFormat } from "@fragiola/charts-react/format";
import { styles } from "./styles";

// Bars and a line on two value axes: the line names its own y axis (`yAxisId`), so it is measured
// apart from the bars while both share the months. The second axis is one more `Chart.Axis`, on
// the plot's end edge, its ticks aligned on the orders' (`alignTicks`), so one set of gridlines
// reads for both. A line's point sits in the middle of its month's band, over the bar.

const months = [
    { month: "Jan", Orders: 420, Conversion: 2.1 },
    { month: "Feb", Orders: 480, Conversion: 2.4 },
    { month: "Mar", Orders: 610, Conversion: 2.9 },
    { month: "Apr", Orders: 570, Conversion: 2.6 },
    { month: "May", Orders: 720, Conversion: 3.3 },
    { month: "Jun", Orders: 810, Conversion: 3.8 },
];
const series = [
    { kind: "bar", x: "month", y: "Orders" },
    { kind: "line", x: "month", y: "Conversion", yAxisId: "rate" },
] as const;
const format = chartFormat({ locale: "en" });
/** room for the legend over the plot and for the second axis at its end */
const insets = { top: 40, end: 44 };
/** the rate's ticks on the orders' gridlines: one set of lines across the plot */
const axes = { rate: { alignTicks: "y" } } as const;

export default function MixedAxes() {
    return (
        <figure className={styles.figure}>
            <figcaption className={styles.caption}>
                Orders and conversion rate (%) per month, 2025
            </figcaption>
            <Chart.Root
                rows={months}
                series={series}
                format={format}
                insets={insets}
                axes={axes}
                className={styles.root}
            >
                <Chart.Plot
                    aria-label="Orders as bars and conversion rate as a line, January to June 2025"
                    aria-roledescription="bar and line chart"
                    className={styles.plot}
                >
                    <Chart.Gridlines
                        axisId="y"
                        lineClassName={styles.gridline}
                    />
                    <Chart.Series className={styles.series} />
                    <Chart.Axis axisId="x" className={styles.axis} />
                    <Chart.Axis axisId="y" className={styles.axis} />
                    <Chart.Axis
                        axisId="rate"
                        edge="end"
                        className={styles.axis}
                    />
                    <Chart.FocusIndicator
                        r={6}
                        className={styles.focusIndicator}
                    />
                </Chart.Plot>
                <Chart.Tooltip
                    scope="axis"
                    data-testid="tooltip"
                    className={styles.tooltip}
                />
                <Chart.Legend
                    role="group"
                    aria-label="Series"
                    className={styles.legend}
                />
            </Chart.Root>
        </figure>
    );
}
