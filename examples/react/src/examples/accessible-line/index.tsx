"use client";

import {
    Chart,
    type ChartAxisState,
    type ChartDocument,
    type ChartPointDatum,
    type SeriesDescriptor,
    type Tick,
} from "@fragiola/charts-react";
import { useId, useState } from "react";
import { announce } from "../_kit/announce";
import { CITY_IDS, demo } from "../_kit/data";
import { format } from "../_kit/format";
import { DataTable } from "./data-table";
import { KeysHelp } from "./keys-help";
import { styles } from "./styles";

// A chart for the keyboard and for a screen reader. The plot is one tab stop, and the focus has
// three levels: the chart, a series, a point. An arrow enters the series and walks them, Enter
// opens one and walks its points, Up and Down change series at the same place, Escape goes back
// up, + and - zoom, Enter on a point selects it, ? says the keys. The library gives the behaviour
// and typed records of what happened; the name, the summary, every announced sentence, the keys'
// help and the table's words are this file's (and `_kit/announce.ts`'s).

const NAMES: Record<string, string> = { lisbon: "Lisbon", porto: "Porto" };
const nameOf = (seriesId: string) => NAMES[seriesId] ?? seriesId;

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

const INSETS = { top: 40, bottom: 32, start: 48, end: 16 };

/** The live region's sentences: the records are the library's, the words are yours. */
const formatAnnouncement = announce.formatter({
    seriesName: nameOf,
    x: format.day,
    y: (value) => `${format.number(value)} degrees`,
});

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

const selectedPoint = (point: ChartPointDatum) => (
    <Chart.Point
        point={point}
        className={styles.selectedPoint(point.seriesId)}
    />
);

const legendItem = (series: SeriesDescriptor) => (
    <Chart.LegendItem seriesId={series.id} className={styles.legendItem}>
        <span aria-hidden="true" className={styles.swatch(series.id)} />
        {nameOf(series.id)}
    </Chart.LegendItem>
);

export default function AccessibleLine() {
    const [data] = useState(demo.temperatures);
    const summaryId = useId();
    return (
        <div className={styles.layout}>
            <p id={summaryId} className={styles.summary}>
                Daily mean temperature in Lisbon and Porto through 2025, 365
                days each. Both peak in late July; Lisbon stays about two
                degrees warmer.
            </p>
            <Chart.Root
                document={DOCUMENT}
                data={data}
                insets={INSETS}
                className={styles.chart}
            >
                <div data-testid="chart" className={styles.frame}>
                    <Chart.Plot
                        aria-label="Daily mean temperature, Lisbon and Porto, 2025"
                        aria-roledescription="line chart"
                        aria-describedby={summaryId}
                        className={styles.plot}
                    >
                        <Chart.Gridlines
                            axisId="temperature"
                            lineClassName={styles.gridline}
                        />
                        <Chart.Series itemClassName={styles.series}>
                            {drawLine}
                        </Chart.Series>
                        <Chart.Brush className={styles.brush} />
                        <Chart.Axis axisId="day">
                            <Chart.AxisTicks>{dayTick}</Chart.AxisTicks>
                        </Chart.Axis>
                        <Chart.Axis axisId="temperature">
                            <Chart.AxisTicks>{temperatureTick}</Chart.AxisTicks>
                        </Chart.Axis>
                        <Chart.SelectedPoints>
                            {selectedPoint}
                        </Chart.SelectedPoints>
                        <Chart.FocusIndicator
                            r={7}
                            data-testid="focus-indicator"
                            className={styles.focusIndicator}
                        />
                    </Chart.Plot>
                    <Chart.LiveRegion
                        data-testid="live-region"
                        className={styles.live}
                        format={formatAnnouncement}
                    />
                    <Chart.Legend aria-label="Cities" className={styles.legend}>
                        {legendItem}
                    </Chart.Legend>
                </div>
                <KeysHelp />
                <DataTable seriesIds={CITY_IDS} seriesName={nameOf} />
            </Chart.Root>
        </div>
    );
}
