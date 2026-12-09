"use client";

import { Chart } from "@fragiola/charts-react";
import { chartFormat } from "@fragiola/charts-react/format";
import { useState } from "react";
import { demo } from "../_kit/data";
import { styles } from "./styles";

// Areas piled over dates: each series names the stack (`stack: true`), and each layer starts
// where the one under it ends. The tooltip reads every plan at the pointer's week.

const series = [
    { kind: "area", x: "week", y: "Free", stack: true },
    { kind: "area", x: "week", y: "Team", stack: true },
    { kind: "area", x: "week", y: "Business", stack: true },
] as const;
const format = chartFormat({ locale: "en", notation: "compact" });
/** room for the legend over the plot, and for the two lines of a time axis' labels under it */
const insets = { top: 40, bottom: 44 };

export default function StackedArea() {
    const [rows] = useState(demo.usersRows);
    return (
        <figure className={styles.figure}>
            <figcaption className={styles.caption}>
                Active users by plan per week, first half of 2025
            </figcaption>
            <Chart.Root
                rows={rows}
                series={series}
                timeZone="UTC"
                format={format}
                insets={insets}
                className={styles.root}
            >
                <Chart.Plot
                    aria-label="Active users per week by plan, January to June 2025, stacked"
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
                    <Chart.Crosshair
                        scope="axis"
                        className={styles.crosshair}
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
                    reversed
                    role="group"
                    aria-label="Plans"
                    className={styles.legend}
                />
            </Chart.Root>
        </figure>
    );
}
