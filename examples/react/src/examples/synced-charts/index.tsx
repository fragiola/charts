"use client";

import {
    Chart,
    type ChartAxisState,
    type ChartData,
    type ChartDocument,
    type HoverTarget,
    type Tick,
    useChartRef,
} from "@fragiola/charts-react";
import { useEffect, useState } from "react";
import { demo } from "../_kit/data";
import { format } from "../_kit/format";
import { styles } from "./styles";
import { syncHover, syncViewports } from "./sync";

// Three charts over the same days, sharing the zoom and the crosshair by value. They have
// different widths and margins, so no pixel is shared: only the day. The zoom is copied through
// the models (each commit is re-run on the others) and the crosshair through the engines (the
// day under one chart's pointer is hovered on the others). Both are `subscribe` and `run` in
// `sync.ts`: the library has no group object, and which charts follow which is the app's.

interface Panel {
    readonly id: string;
    readonly name: string;
    readonly unit: string;
    readonly label: string;
    /** each chart its own layout: the sync is by value, never by pixel */
    readonly insets: {
        top: number;
        bottom: number;
        start: number;
        end: number;
    };
}

const PANELS: readonly Panel[] = [
    {
        id: "solar",
        name: "Solar",
        unit: "MWh",
        label: "Daily output of the solar farm in 2025",
        insets: { top: 28, bottom: 28, start: 48, end: 16 },
    },
    {
        id: "wind",
        name: "Wind",
        unit: "MWh",
        label: "Daily output of the wind farm in 2025",
        insets: { top: 28, bottom: 28, start: 96, end: 48 },
    },
    {
        id: "lisbon",
        name: "Lisbon",
        unit: "°C",
        label: "Daily mean temperature in Lisbon in 2025",
        insets: { top: 28, bottom: 28, start: 48, end: 16 },
    },
];

const documentOf = (seriesId: string): ChartDocument => ({
    version: 1,
    axes: [
        { id: "day", dimension: "x", scale: "time", timeZone: "UTC" },
        { id: "value", dimension: "y", scale: "linear", nice: true },
    ],
    series: [{ id: seriesId, kind: "line", xAxisId: "day", yAxisId: "value" }],
});
const DOCUMENTS = PANELS.map((panel) => documentOf(panel.id));

const drawLine = () => <Chart.Line className={styles.line} />;

const dayTick = (tick: Tick, axis: ChartAxisState) => (
    <Chart.AxisTick tick={tick}>
        <line y2={5} className={styles.tickMark} />
        <text y={20} textAnchor="middle" className={styles.tickLabel}>
            {format.tick(tick.value, axis.interval)}
        </text>
    </Chart.AxisTick>
);

const valueTick = (tick: Tick) => (
    <Chart.AxisTick tick={tick}>
        <text x={-8} dy="0.32em" textAnchor="end" className={styles.tickLabel}>
            {format.number(tick.value)}
        </text>
    </Chart.AxisTick>
);

const UNITS = Object.fromEntries(PANELS.map((panel) => [panel.id, panel.unit]));

const tooltipContent = (target: HoverTarget) => (
    <>
        <span className={styles.tooltipDay}>{format.day(target.x)}</span>
        <span className={styles.tooltipValue}>
            {format.number(target.y)} {UNITS[target.seriesId]}
        </span>
    </>
);

/** One store for the three series: the farms' output and a city's temperature. */
function loadData(): ChartData {
    const data = demo.energy();
    const lisbon = demo.temperatures().get("lisbon");
    if (lisbon) data.set("lisbon", { x: lisbon.x, y: lisbon.y });
    return data;
}

export default function SyncedCharts() {
    const [data] = useState(loadData);
    // a handle per chart: its model and engine, once it is mounted
    const first = useChartRef();
    const second = useChartRef();
    const third = useChartRef();
    const refs = [first, second, third];
    const [a, b, c] = [first.current, second.current, third.current];

    useEffect(() => {
        if (!a || !b || !c) return;
        const stopViewports = syncViewports([a.model, b.model, c.model], "day");
        const stopHover = syncHover([a.engine, b.engine, c.engine], "day");
        return () => {
            stopViewports();
            stopHover();
        };
    }, [a, b, c]);

    return (
        <div className={styles.layout}>
            {PANELS.map((panel, index) => (
                <Chart.Root
                    key={panel.id}
                    chartRef={refs[index]}
                    document={DOCUMENTS[index]}
                    data={data}
                    insets={panel.insets}
                    data-testid={`chart-${panel.id}`}
                    className={styles.root(index)}
                >
                    <Chart.Plot
                        aria-label={panel.label}
                        aria-roledescription="line chart"
                        className={styles.plot}
                    >
                        <Chart.Gridlines
                            axisId="value"
                            lineClassName={styles.gridline}
                        />
                        <Chart.Series itemClassName={styles.series(index)}>
                            {drawLine}
                        </Chart.Series>
                        <Chart.Axis axisId="day">
                            <Chart.AxisTicks>{dayTick}</Chart.AxisTicks>
                        </Chart.Axis>
                        <Chart.Axis axisId="value">
                            <Chart.AxisTicks>{valueTick}</Chart.AxisTicks>
                        </Chart.Axis>
                        <Chart.Crosshair>
                            <Chart.CrosshairLine
                                className={styles.crosshairLine}
                            />
                            <Chart.CrosshairMarker
                                className={styles.crosshairMarker(index)}
                            />
                        </Chart.Crosshair>
                        <Chart.FocusIndicator
                            r={6}
                            className={styles.focusIndicator}
                        />
                    </Chart.Plot>
                    <span className={styles.name}>
                        {panel.name}, {panel.unit}
                    </span>
                    <Chart.Tooltip
                        data-testid={`tooltip-${panel.id}`}
                        offset={12}
                        className={styles.tooltip}
                    >
                        {tooltipContent}
                    </Chart.Tooltip>
                </Chart.Root>
            ))}
        </div>
    );
}
