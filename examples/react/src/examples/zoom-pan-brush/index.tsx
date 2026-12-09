"use client";

import {
    Chart,
    type ChartAxisState,
    type ChartBrushHandleState,
    type ChartBrushState,
    type ChartDocument,
    type HoverTarget,
    type Tick,
} from "@fragiola/charts-react";
import { useState } from "react";
import { SegmentedControl } from "#/components/ui/segmented-control";
import { CITY_IDS, demo } from "../_kit/data";
import { format } from "../_kit/format";
import { styles } from "./styles";
import { Toolbar } from "./toolbar";

// Zoom, pan and brush. The plot turns the wheel, a drag and a pinch into viewport commands; the
// brush only marks a period, and what happens there is the app's: here a button zooms to it
// (`viewport.fit` with `to: "brush"`). The brush's two ends are `Chart.BrushHandle`s: draggable,
// and a slider each for the keyboard, named and worded by the app. The brushed period itself
// drags to move it, and is a slider too (`focusable`). A plain drag pans and Shift + drag
// brushes; the switch swaps the two (`dragAction`).

type DragAction = "pan" | "brush";

const NAMES: Record<string, string> = { lisbon: "Lisbon", porto: "Porto" };

const DOCUMENT: ChartDocument = {
    version: 1,
    axes: [
        { id: "day", dimension: "x", scale: "time", timeZone: "UTC" },
        { id: "temperature", dimension: "y", scale: "linear", nice: true },
    ],
    series: CITY_IDS.map((id) => ({
        id,
        kind: "line" as const,
        xAxisId: "day",
        yAxisId: "temperature",
    })),
};

const INSETS = { top: 16, bottom: 32, start: 48, end: 16 };

const drawLine = () => <Chart.Line className={styles.line} />;

const dayTick = (tick: Tick, axis: ChartAxisState) => (
    <Chart.AxisTick tick={tick}>
        <line y2={5} className={styles.tickMark} />
        <text y={20} textAnchor="middle" className={styles.tickLabel}>
            {format.tick(tick.value, axis.interval)}
        </text>
    </Chart.AxisTick>
);

const temperatureTick = (tick: Tick) => (
    <Chart.AxisTick tick={tick}>
        <text x={-8} dy="0.32em" textAnchor="end" className={styles.tickLabel}>
            {format.number(tick.value)}°
        </text>
    </Chart.AxisTick>
);

/** What a screen reader says for a handle's value: the day, not its milliseconds. */
const handleDay = (state: ChartBrushHandleState) => format.day(state.value);

/** And for the brushed period as a whole: its first and last days. */
const periodDays = (state: ChartBrushState) => {
    const range = state.view.ranges[0]?.range;
    return range ? `${format.day(range[0])} to ${format.day(range[1])}` : "";
};

const tooltipContent = (target: HoverTarget) => (
    <>
        <span className={styles.tooltipSeries(target.seriesId)}>
            {NAMES[target.seriesId]}
        </span>
        <span className={styles.tooltipDay}>{format.day(target.x)}</span>
        <span className={styles.tooltipValue}>
            {format.number(target.y)} °C
        </span>
    </>
);

export default function ZoomPanBrush() {
    const [data] = useState(demo.temperatures);
    const [dragAction, setDragAction] = useState<DragAction>("pan");
    return (
        <Chart.Root
            document={DOCUMENT}
            data={data}
            insets={INSETS}
            // what a plain drag does; Shift + drag does the other
            dragAction={dragAction}
            data-testid="chart"
            className={styles.root}
        >
            <div className={styles.bar}>
                <SegmentedControl.Root
                    aria-label="A drag"
                    value={dragAction}
                    onValueChange={(value) => {
                        if (value) setDragAction(value as DragAction);
                    }}
                >
                    <SegmentedControl.Item value="pan">
                        Drag pans
                    </SegmentedControl.Item>
                    <SegmentedControl.Item value="brush">
                        Drag brushes
                    </SegmentedControl.Item>
                </SegmentedControl.Root>
                {/* inside the root, where `useChart` finds the model */}
                <Toolbar />
            </div>
            <div className={styles.frame}>
                <Chart.Plot
                    aria-label="Daily mean temperature, Lisbon and Porto, 2025"
                    aria-roledescription="line chart"
                    className={styles.plot}
                >
                    <Chart.Gridlines
                        axisId="temperature"
                        lineClassName={styles.gridline}
                    />
                    <Chart.Series itemClassName={styles.series}>
                        {drawLine}
                    </Chart.Series>
                    <Chart.Axis axisId="day">
                        <Chart.AxisTicks>{dayTick}</Chart.AxisTicks>
                    </Chart.Axis>
                    <Chart.Axis axisId="temperature">
                        <Chart.AxisTicks>{temperatureTick}</Chart.AxisTicks>
                    </Chart.Axis>
                    <Chart.Brush
                        focusable
                        aria-label="Brushed period"
                        valueText={periodDays}
                        className={styles.brush}
                    />
                    <Chart.BrushHandle
                        edge="start"
                        aria-label="Brushed period, first day"
                        valueText={handleDay}
                        className={styles.brushHandle}
                    />
                    <Chart.BrushHandle
                        edge="end"
                        aria-label="Brushed period, last day"
                        valueText={handleDay}
                        className={styles.brushHandle}
                    />
                    <Chart.Crosshair>
                        <Chart.CrosshairLine className={styles.crosshairLine} />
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
                    data-testid="tooltip"
                    offset={12}
                    className={styles.tooltip}
                >
                    {tooltipContent}
                </Chart.Tooltip>
            </div>
        </Chart.Root>
    );
}
