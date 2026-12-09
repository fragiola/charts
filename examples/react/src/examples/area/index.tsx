"use client";

import { Chart } from "@fragiola/charts-react";
import { chartFormat } from "@fragiola/charts-react/format";
import { styles } from "./styles";

// An area over months: the fill under a line, down to zero (an area is measured from it, so the
// value axis starts there). `curve` smooths it without overshooting a point. The default series
// part draws an area as two paths: the fill, and its top edge as a line.

const signups = [
    { month: "Jan", signups: 310 },
    { month: "Feb", signups: 420 },
    { month: "Mar", signups: 390 },
    { month: "Apr", signups: 560 },
    { month: "May", signups: 640 },
    { month: "Jun", signups: 610 },
    { month: "Jul", signups: 790 },
    { month: "Aug", signups: 880 },
];
const series = [
    { kind: "area", x: "month", y: "signups", curve: "monotone" },
] as const;
const format = chartFormat({ locale: "en" });

export default function Area() {
    return (
        <figure className={styles.figure}>
            <figcaption className={styles.caption}>
                New accounts per month, 2025
            </figcaption>
            <Chart.Root
                rows={signups}
                series={series}
                format={format}
                className={styles.root}
            >
                <Chart.Plot
                    aria-label="New accounts per month, January to August 2025"
                    aria-roledescription="area chart"
                    className={styles.plot}
                >
                    <Chart.Gridlines
                        axisId="y"
                        lineClassName={styles.gridline}
                    />
                    <Chart.Series className={styles.series} />
                    <Chart.Axis axisId="x" className={styles.axis} />
                    <Chart.Axis axisId="y" className={styles.axis} />
                    <Chart.Crosshair className={styles.crosshair} />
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
