"use client";

import {
    Chart,
    type ChartAxisState,
    type ChartDocument,
    type HoverTarget,
    type RenderedProps,
    type Tick,
    useChartHover,
    useChartLegendItem,
} from "@fragiola/charts-react";
import { useState } from "react";
import { demo } from "../_kit/data";
import { format } from "../_kit/format";
import { styles } from "./styles";

// Five ways to make a part yours, on one chart. The value ticks are drawn as pills and the time
// ticks mark the first of each month (a children function per tick); the wind line is dashed (a
// `className` that is a function of the part's state); the tooltip's element is an `aside` (the
// `render` prop); the legend's switches are your own buttons on the `useChartLegendItem` hook;
// and a readout outside the plot reads the hover with `useChartHover`. No part is wrapped and no
// DOM is queried.

const NAMES: Record<string, string> = { solar: "Solar", wind: "Wind" };

const DOCUMENT: ChartDocument = {
    version: 1,
    axes: [
        { id: "day", dimension: "x", scale: "time", timeZone: "UTC" },
        { id: "output", dimension: "y", scale: "linear", nice: true },
    ],
    series: [
        { id: "solar", kind: "line", xAxisId: "day", yAxisId: "output" },
        { id: "wind", kind: "line", xAxisId: "day", yAxisId: "output" },
    ],
};

/** room for the pills on the start edge, and for two heights of time ticks */
const INSETS = { top: 16, bottom: 36, start: 64, end: 16 };

const DAY_OF_MONTH = new Intl.DateTimeFormat("en", {
    day: "numeric",
    timeZone: "UTC",
});

// Renderers live outside the component: a stable function re-renders only what changed.
const drawLine = () => <Chart.Line className={styles.line} />;

/** Time ticks: a taller mark and a stronger label on the first of a month. */
const dayTick = (tick: Tick, axis: ChartAxisState) => {
    const monthStart = DAY_OF_MONTH.format(tick.value) === "1";
    return (
        <Chart.AxisTick
            tick={tick}
            data-month-start={monthStart ? "" : undefined}
            className={styles.dayTick}
        >
            <line y2={monthStart ? 10 : 5} className={styles.tickMark} />
            <text
                y={monthStart ? 26 : 21}
                textAnchor="middle"
                className={styles.dayLabel}
            >
                {format.tick(tick.value, axis.interval)}
            </text>
        </Chart.AxisTick>
    );
};

/** Value ticks as pills on the start edge: any SVG goes inside a tick. */
const outputTick = (tick: Tick) => (
    <Chart.AxisTick tick={tick}>
        <rect
            x={-56}
            y={-9}
            width={48}
            height={18}
            rx={9}
            className={styles.pill}
        />
        <text
            x={-32}
            dy="0.32em"
            textAnchor="middle"
            className={styles.pillLabel}
        >
            {format.number(tick.value)}
        </text>
    </Chart.AxisTick>
);

/** The tooltip's element replaced: the part's props go on an element of your choice. */
const tooltipElement = (props: RenderedProps) => <aside {...props} />;

const tooltipContent = (target: HoverTarget) => (
    <>
        <strong className={styles.tooltipSeries}>
            {NAMES[target.seriesId]}
        </strong>
        <span className={styles.tooltipValue}>
            {format.number(target.y)} MWh
        </span>
    </>
);

/** A legend entry built on the hook: your own button, with the part's props and state. */
function LegendSwitch(props: { seriesId: string }) {
    const { state, props: own } = useChartLegendItem(props.seriesId);
    return (
        <button {...own} type="button" className={styles.legendSwitch}>
            <svg
                aria-hidden="true"
                viewBox="0 0 20 8"
                className={styles.swatch(props.seriesId)}
            >
                <line
                    x1={1}
                    x2={19}
                    y1={4}
                    y2={4}
                    className={styles.swatchLine(props.seriesId)}
                />
            </svg>
            {NAMES[props.seriesId]}
            <span className={styles.legendState}>
                {state.hidden ? "off" : "on"}
            </span>
        </button>
    );
}

/** A readout outside the plot, fed by the hover hook: only it re-renders as the pointer moves. */
function Readout() {
    const hover = useChartHover();
    const target = hover?.target;
    return (
        <output data-testid="readout" className={styles.readout}>
            {target
                ? `${NAMES[target.seriesId]} on ${format.day(target.x)}: ${format.number(target.y)} MWh`
                : "Hover the chart"}
        </output>
    );
}

export default function CustomRender() {
    const [data] = useState(demo.energy);
    return (
        <Chart.Root
            document={DOCUMENT}
            data={data}
            insets={INSETS}
            data-testid="chart"
            className={styles.root}
        >
            <div className={styles.bar}>
                <fieldset aria-label="Series" className={styles.legend}>
                    <LegendSwitch seriesId="solar" />
                    <LegendSwitch seriesId="wind" />
                </fieldset>
                <Readout />
            </div>
            <div className={styles.frame}>
                <Chart.Plot
                    aria-label="Daily output of the solar and wind farms in 2025"
                    aria-roledescription="line chart"
                    className={styles.plot}
                >
                    <Chart.Gridlines
                        axisId="day"
                        lineClassName={styles.gridline}
                    />
                    <Chart.Series itemClassName={styles.series}>
                        {drawLine}
                    </Chart.Series>
                    <Chart.Axis axisId="day">
                        <Chart.AxisTicks>{dayTick}</Chart.AxisTicks>
                    </Chart.Axis>
                    <Chart.Axis axisId="output">
                        <Chart.AxisTicks>{outputTick}</Chart.AxisTicks>
                    </Chart.Axis>
                    <Chart.Crosshair>
                        <Chart.CrosshairLine className={styles.crosshairLine} />
                        <Chart.CrosshairLine
                            dimension="y"
                            className={styles.crosshairLine}
                        />
                        <Chart.CrosshairMarker
                            className={styles.crosshairMarker}
                        />
                    </Chart.Crosshair>
                    <Chart.FocusIndicator
                        r={6}
                        className={styles.focusIndicator}
                    />
                </Chart.Plot>
                <Chart.Tooltip
                    render={tooltipElement}
                    data-testid="tooltip"
                    side="top"
                    offset={14}
                    className={styles.tooltip}
                >
                    {tooltipContent}
                </Chart.Tooltip>
            </div>
        </Chart.Root>
    );
}
