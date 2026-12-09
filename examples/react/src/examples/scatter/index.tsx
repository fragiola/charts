"use client";

import { Chart } from "@fragiola/charts-react";
import { chartFormat } from "@fragiola/charts-react/format";
import { useState } from "react";
import { demo } from "../_kit/data";
import { styles } from "./styles";

// A scatter plot from rows in no order: two number fields, a point per row. Both axes keep the
// data's own ends (a scatter is not measured from zero) and both have gridlines. The points are
// SVG circles here; for thousands of them, see the canvas example.

const series = [{ kind: "scatter", x: "height", y: "weight" }] as const;
const format = chartFormat({ locale: "en" });

export default function Scatter() {
    const [rows] = useState(() => demo.measurements(160));
    return (
        <figure className={styles.figure}>
            <figcaption className={styles.caption}>
                Height (cm) and weight (kg) of 160 people
            </figcaption>
            <Chart.Root
                rows={rows}
                series={series}
                format={format}
                className={styles.root}
            >
                <Chart.Plot
                    aria-label="Weight against height for 160 people"
                    aria-roledescription="scatter plot"
                    className={styles.plot}
                >
                    <Chart.Gridlines
                        axisId="x"
                        lineClassName={styles.gridline}
                    />
                    <Chart.Gridlines
                        axisId="y"
                        lineClassName={styles.gridline}
                    />
                    <Chart.Series className={styles.series} />
                    <Chart.Axis axisId="x" className={styles.axis} />
                    <Chart.Axis axisId="y" className={styles.axis} />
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
