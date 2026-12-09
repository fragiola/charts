"use client";

import { Chart } from "@fragiola/charts-react";
import { chartFormat } from "@fragiola/charts-react/format";
import { useState } from "react";
import { styles } from "./styles";

// A chart whose rows come and go. With no rows it is an empty chart, not an error: `Chart.Empty`
// renders the app's message over the plot while no series has a point. When the rows arrive the
// same root draws them: nothing is remounted, and nothing here is configured twice.

const tickets = [
    { day: "Mon", tickets: 14 },
    { day: "Tue", tickets: 22 },
    { day: "Wed", tickets: 17 },
    { day: "Thu", tickets: 25 },
    { day: "Fri", tickets: 11 },
];
const none: typeof tickets = [];
const series = [{ kind: "bar", x: "day", y: "tickets" }] as const;
const format = chartFormat({ locale: "en" });

export default function EmptyState() {
    const [loaded, setLoaded] = useState(true);
    return (
        <figure className={styles.figure}>
            <div className={styles.header}>
                <figcaption className={styles.caption}>
                    Support tickets opened this week
                </figcaption>
                <button
                    type="button"
                    onClick={() => setLoaded(!loaded)}
                    className={styles.button}
                >
                    {loaded ? "Clear the data" : "Load the data"}
                </button>
            </div>
            <Chart.Root
                rows={loaded ? tickets : none}
                series={series}
                format={format}
                className={styles.root}
            >
                <Chart.Plot
                    aria-label="Support tickets opened per day this week"
                    aria-roledescription="bar chart"
                    className={styles.plot}
                >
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
                <Chart.Empty className={styles.empty}>
                    No tickets to show yet
                </Chart.Empty>
                <Chart.Tooltip
                    data-testid="tooltip"
                    className={styles.tooltip}
                />
            </Chart.Root>
        </figure>
    );
}
