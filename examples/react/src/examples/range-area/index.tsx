"use client";

import { Chart } from "@fragiola/charts-react";
import { chartFormat } from "@fragiola/charts-react/format";
import { styles } from "./styles";

// A range area: a band between two fields of each row. `base` names the field the area starts
// from (the lows), `y` the one it reaches (the highs); the value axis spans both, with no forced
// zero. The series draws the fill and both edges: `Chart.Line` is the top edge and
// `<Chart.Line edge="base" />` the lower one (`data-edge="base"`). The tooltip writes the base
// as a second value (`data-field="base"`).

const temperatures = [
    { month: "Jan", low: -3, high: 4 },
    { month: "Feb", low: -2, high: 6 },
    { month: "Mar", low: 1, high: 11 },
    { month: "Apr", low: 5, high: 16 },
    { month: "May", low: 9, high: 21 },
    { month: "Jun", low: 13, high: 25 },
    { month: "Jul", low: 15, high: 28 },
    { month: "Aug", low: 14, high: 27 },
    { month: "Sep", low: 10, high: 22 },
    { month: "Oct", low: 6, high: 15 },
    { month: "Nov", low: 2, high: 8 },
    { month: "Dec", low: -2, high: 5 },
];
const series = [
    {
        kind: "area",
        x: "month",
        y: "high",
        base: "low",
        id: "Temperature",
        curve: "monotone",
    },
] as const;
const format = chartFormat({ locale: "en" });

// Renderers live outside the component: a stable function re-renders only what changed.
const drawRange = () => (
    <>
        <Chart.Area />
        <Chart.Line />
        <Chart.Line edge="base" />
    </>
);

export default function RangeArea() {
    return (
        <figure className={styles.figure}>
            <figcaption className={styles.caption}>
                Average daily low and high per month, °C
            </figcaption>
            <Chart.Root
                rows={temperatures}
                series={series}
                format={format}
                className={styles.root}
            >
                <Chart.Plot
                    aria-label="Average daily low and high temperature per month"
                    aria-roledescription="range area chart"
                    className={styles.plot}
                >
                    <Chart.Gridlines
                        axisId="y"
                        lineClassName={styles.gridline}
                    />
                    <Chart.Series className={styles.series}>
                        {drawRange}
                    </Chart.Series>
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
