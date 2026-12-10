"use client";

import { Chart, type ChartPointDatum } from "@fragiola/charts-react";
import { chartFormat } from "@fragiola/charts-react/format";
import { styles } from "./styles";

// A dumbbell: a `rule` series from each team's 2024 score (`base`) to its 2025 score (`x`, the
// field a horizontal rule measures). The string field is the series' `y`, so the rules stand
// sideways, one per team, top-down in the rows' order. `Chart.Points` draws the heads at the
// value ends, and `<Chart.Points end="base">` the ones at the base ends (hollow here). The
// tooltip writes both values; Up and Down walk the teams.

const teams = [
    { team: "Platform", before: 62, after: 78 },
    { team: "Payments", before: 71, after: 74 },
    { team: "Search", before: 55, after: 69 },
    { team: "Mobile", before: 80, after: 72 },
    { team: "Support", before: 48, after: 66 },
];
const series = [
    { kind: "rule", x: "after", base: "before", y: "team", id: "Score" },
] as const;
const format = chartFormat({ locale: "en" });
/** room for the team names at the start */
const insets = { start: 80 };
/** the score axis from 40 to 90: no head sits on the plot's edge */
const axes = { x: { extent: [40, 90] } } as const;

// Renderers live outside the component: a stable function re-renders only what changed.
const drawBasePoint = (point: ChartPointDatum) => (
    <Chart.Point point={point} className={styles.basePoint} />
);
const drawDumbbell = () => (
    <>
        <Chart.Rules />
        <Chart.Points end="base">{drawBasePoint}</Chart.Points>
        <Chart.Points />
    </>
);

export default function Dumbbell() {
    return (
        <figure className={styles.figure}>
            <figcaption className={styles.caption}>
                Team satisfaction score, 2024 to 2025
            </figcaption>
            <Chart.Root
                rows={teams}
                series={series}
                format={format}
                insets={insets}
                axes={axes}
                height={300}
                className={styles.root}
            >
                <Chart.Plot
                    aria-label="Team satisfaction score from 2024 to 2025, five teams"
                    aria-roledescription="dumbbell chart"
                    className={styles.plot}
                >
                    <Chart.Gridlines
                        axisId="x"
                        lineClassName={styles.gridline}
                    />
                    <Chart.Series className={styles.series}>
                        {drawDumbbell}
                    </Chart.Series>
                    <Chart.Axis axisId="x" className={styles.axis} />
                    <Chart.Axis axisId="y" className={styles.axis} />
                    <Chart.FocusIndicator
                        r={7}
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
