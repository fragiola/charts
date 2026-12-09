"use client";

import { Chart } from "@fragiola/charts-react";
import { chartFormat } from "@fragiola/charts-react/format";
import { useState } from "react";
import { demo } from "../_kit/data";
import { styles } from "./styles";

// Two series over dates: a `Date` field is a time axis, with its ticks and their labels chosen
// from the span shown. A series with no `id` takes its field's name, which is what the legend
// and the tooltip show: the fields are named as they should read. The tooltip and the
// crosshair show every series at the pointer's day
// (`scope="axis"`). Wheel zooms, drag pans, a double click resets.

const series = [
    { kind: "line", x: "day", y: "Solar" },
    { kind: "line", x: "day", y: "Wind" },
] as const;
const format = chartFormat({ locale: "en" });
/** room for the legend over the plot, and for the two lines of a time axis' labels under it */
const insets = { top: 40, bottom: 44 };

export default function TimeLines() {
    const [rows] = useState(demo.energyRows);
    return (
        <figure className={styles.figure}>
            <figcaption className={styles.caption}>
                Daily output in the first quarter of 2025, MWh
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
                    aria-label="Daily output of the solar and wind farms, January to March 2025"
                    aria-roledescription="line chart"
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
                    role="group"
                    aria-label="Series"
                    className={styles.legend}
                />
            </Chart.Root>
        </figure>
    );
}
