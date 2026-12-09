"use client";

import {
    Chart,
    type ChartAxisState,
    type ChartDocument,
    type ChartPointDatum,
    type HoverTarget,
    type Tick,
} from "@fragiola/charts-react";
import { useEffect, useRef, useState } from "react";
import { Clickable } from "#/components/atoms/clickable";
import { announce } from "../_kit/announce";
import { demo } from "../_kit/data";
import { format } from "../_kit/format";
import { FollowControls } from "./follow-controls";
import { styles } from "./styles";

// A live feed on the append path. The store keeps its last 50 000 points (`maxLength`) and the
// app only appends: 20 more every 200 ms, the oldest 20 dropped with them. The chart follows
// by itself: an axis that is not zoomed shows the whole window, a zoomed axis whose view ends at
// the newest point keeps its span and moves with the feed, and one that was scrolled back stays
// where it is until "Go live". The hover, the selection and the keyboard's focus move with
// their points, and a screen reader hears the new data as a sentence of the app's, at most once
// every few seconds.

const WINDOW = 50_000;
const PER_TICK = 20;
const TICK_MS = 200;

const DOCUMENT: ChartDocument = {
    version: 1,
    axes: [
        { id: "time", dimension: "x", scale: "time", timeZone: "UTC" },
        { id: "value", dimension: "y", scale: "linear", nice: true },
    ],
    series: [{ id: "feed", kind: "line", xAxisId: "time", yAxisId: "value" }],
};

const INSETS = { top: 16, bottom: 32, start: 48, end: 16 };

/** The app's sentences: a stream's new points are said like any other change. */
const formatAnnouncement = announce.formatter({
    seriesName: () => "Sensor",
    x: format.instant,
    y: format.number,
});

const drawLine = () => <Chart.Line className={styles.line} />;

const timeTick = (tick: Tick, axis: ChartAxisState) => (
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

const selectedPoint = (point: ChartPointDatum) => (
    <Chart.Point point={point} className={styles.selectedPoint} />
);

const tooltipContent = (target: HoverTarget) => (
    <>
        <span className={styles.tooltipTime}>{format.instant(target.x)}</span>
        <span className={styles.tooltipValue}>{format.number(target.y)}</span>
    </>
);

export default function Streaming() {
    const [feed] = useState(() => demo.feed("feed", WINDOW));
    const [running, setRunning] = useState(true);
    const status = useRef<HTMLOutputElement>(null);

    useEffect(() => {
        if (!running) return;
        let appended = Number(status.current?.dataset.appended ?? 0);
        const timer = setInterval(() => {
            // all the app does: the store grows, drops its oldest points and tells the chart
            const result = feed.data.append("feed", feed.next(PER_TICK));
            if (!result.ok) return;
            appended += PER_TICK;
            // written straight to the DOM: a counter is no reason to render the example
            if (status.current) {
                status.current.dataset.appended = String(appended);
                status.current.textContent = `${format.number(appended)} points appended`;
            }
        }, TICK_MS);
        return () => clearInterval(timer);
    }, [running, feed]);

    return (
        <Chart.Root
            document={DOCUMENT}
            data={feed.data}
            insets={INSETS}
            data-testid="chart"
            className={styles.root}
        >
            <div className={styles.bar}>
                <Clickable.Button
                    variant="outline"
                    size="sm"
                    aria-pressed={!running}
                    onClick={() => setRunning(!running)}
                >
                    {running ? "Pause" : "Resume"}
                </Clickable.Button>
                {/* inside the root, where `useChart` finds the model */}
                <FollowControls />
                <output
                    ref={status}
                    data-testid="feed-status"
                    data-appended="0"
                    className={styles.status}
                >
                    0 points appended
                </output>
            </div>
            <div className={styles.frame}>
                <Chart.Plot
                    aria-label="A sensor's readings, one a minute, live"
                    aria-roledescription="line chart"
                    className={styles.plot}
                >
                    <Chart.Gridlines
                        axisId="value"
                        lineClassName={styles.gridline}
                    />
                    <Chart.Series itemClassName={styles.series}>
                        {drawLine}
                    </Chart.Series>
                    <Chart.Axis axisId="time">
                        <Chart.AxisTicks>{timeTick}</Chart.AxisTicks>
                    </Chart.Axis>
                    <Chart.Axis axisId="value">
                        <Chart.AxisTicks>{valueTick}</Chart.AxisTicks>
                    </Chart.Axis>
                    <Chart.SelectedPoints>{selectedPoint}</Chart.SelectedPoints>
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
                <Chart.LiveRegion
                    data-testid="live-region"
                    className={styles.live}
                    format={formatAnnouncement}
                />
            </div>
        </Chart.Root>
    );
}
