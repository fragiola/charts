"use client";

import { Chart } from "@fragiola/charts-react";
import { chartFormat } from "@fragiola/charts-react/format";
import { styles } from "./styles";

// A streamgraph: areas piled as a stack (`stack: true`), on a baseline that moves instead of
// zero. The value axis says how: `stackOffset: "wiggle"` moves the baseline so the layers slope
// as little as they can ("silhouette" would centre each month on zero), and
// `stackOrder: "inside-out"` puts the largest genre in the middle and the others around it. The
// value axis has no zero to show, so only the months are drawn; the tooltip reads every genre's
// hours at the pointer's month.

const hours = {
    Pop: [42, 45, 48, 52, 58, 63, 70, 66, 58, 52, 48, 46],
    Rock: [30, 29, 28, 27, 26, 26, 25, 27, 29, 31, 33, 34],
    "Hip-hop": [18, 20, 24, 28, 32, 35, 37, 38, 36, 33, 30, 28],
    Jazz: [12, 13, 12, 11, 10, 9, 9, 10, 12, 14, 16, 18],
    Electronic: [8, 10, 14, 20, 28, 36, 42, 40, 30, 20, 14, 10],
};
const rows = hours.Pop.map((_, month) => ({
    month: new Date(Date.UTC(2025, month, 1)),
    Pop: hours.Pop[month],
    Rock: hours.Rock[month],
    "Hip-hop": hours["Hip-hop"][month],
    Jazz: hours.Jazz[month],
    Electronic: hours.Electronic[month],
}));
const series = [
    { kind: "area", x: "month", y: "Pop", stack: true, curve: "monotone" },
    { kind: "area", x: "month", y: "Rock", stack: true, curve: "monotone" },
    { kind: "area", x: "month", y: "Hip-hop", stack: true, curve: "monotone" },
    { kind: "area", x: "month", y: "Jazz", stack: true, curve: "monotone" },
    {
        kind: "area",
        x: "month",
        y: "Electronic",
        stack: true,
        curve: "monotone",
    },
] as const;
const axes = {
    y: { stackOffset: "wiggle", stackOrder: "inside-out" },
} as const;
const format = chartFormat({ locale: "en" });
/** room for the legend over the plot, and for the two lines of a time axis' labels under it */
const insets = { top: 40, bottom: 44 };

export default function Streamgraph() {
    return (
        <figure className={styles.figure}>
            <figcaption className={styles.caption}>
                Listening hours by genre per month, 2025, thousands
            </figcaption>
            <Chart.Root
                rows={rows}
                series={series}
                axes={axes}
                timeZone="UTC"
                format={format}
                insets={insets}
                className={styles.root}
            >
                <Chart.Plot
                    aria-label="Listening hours per month by genre, 2025, as a streamgraph"
                    aria-roledescription="streamgraph"
                    className={styles.plot}
                >
                    <Chart.Series className={styles.series} />
                    <Chart.Axis axisId="x" className={styles.axis} />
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
                    aria-label="Genres"
                    className={styles.legend}
                />
            </Chart.Root>
        </figure>
    );
}
