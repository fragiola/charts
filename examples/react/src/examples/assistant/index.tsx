"use client";

import {
    Chart,
    type ChartAxisState,
    type ChartDocument,
    type ChartPointDatum,
    type HoverTarget,
    type SeriesDescriptor,
    type Tick,
    useChartRef,
} from "@fragiola/charts-react";
import { useEffect, useState } from "react";
import { Clickable } from "#/components/atoms/clickable";
import { CITY_IDS, demo } from "../_kit/data";
import { format } from "../_kit/format";
import { answer, type Exchange, keepOneVisible, REQUESTS } from "./assistant";
import { styles } from "./styles";
import { Transcript } from "./transcript";

// An assistant driving the chart by JSON. There is no network and no API key here: the
// "assistant" is a script (`assistant.ts`) that answers each request with the tool calls a model
// would write, mistakes included. Everything else is real. The tools are the model's own
// catalogue (`model.get("commands")`: names, descriptions, JSON Schemas); each call goes through
// `model.dispatch` as untrusted JSON; a call that is malformed, unknown or not allowed comes
// back as an error with a code and a path, never a throw, and the script's next call is its
// correction. A middleware is the permission boundary: this app never lets the last visible
// city be hidden, whoever asks.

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

const INSETS = { top: 40, bottom: 32, start: 48, end: 16 };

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

const legendItem = (series: SeriesDescriptor) => (
    <Chart.LegendItem seriesId={series.id} className={styles.legendItem}>
        <span aria-hidden="true" className={styles.swatch(series.id)} />
        {NAMES[series.id]}
    </Chart.LegendItem>
);

export default function Assistant() {
    const [data] = useState(demo.temperatures);
    const chart = useChartRef();
    const model = chart.current?.model;
    const [exchanges, setExchanges] = useState<readonly Exchange[]>([]);

    // the app's rule, on every command whoever runs it: the returned function removes it
    useEffect(() => model?.use(keepOneVisible), [model]);

    const ask = (request: (typeof REQUESTS)[number]) => {
        if (!model) return;
        const exchange = answer(model, data, request);
        setExchanges((before) => [
            { ...exchange, id: (before[0]?.id ?? 0) + 1 },
            ...before,
        ]);
    };

    return (
        <div className={styles.layout}>
            <Chart.Root
                document={DOCUMENT}
                data={data}
                insets={INSETS}
                chartRef={chart}
                data-testid="chart"
                className={styles.root}
            >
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
                    <Chart.Brush className={styles.brush} />
                    <Chart.Axis axisId="day">
                        <Chart.AxisTicks>{dayTick}</Chart.AxisTicks>
                    </Chart.Axis>
                    <Chart.Axis axisId="temperature">
                        <Chart.AxisTicks>{temperatureTick}</Chart.AxisTicks>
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
                <Chart.Legend
                    role="group"
                    aria-label="Cities"
                    className={styles.legend}
                >
                    {legendItem}
                </Chart.Legend>
            </Chart.Root>
            <div className={styles.panel}>
                <fieldset className={styles.requests}>
                    <legend className={styles.requestsTitle}>
                        Ask the assistant
                        {model
                            ? ` (it has ${model.get("commands").length} tools, from the model's catalogue)`
                            : ""}
                    </legend>
                    {REQUESTS.map((request) => (
                        <Clickable.Button
                            key={request.prompt}
                            variant="outline"
                            size="sm"
                            onClick={() => ask(request)}
                        >
                            {request.prompt}
                        </Clickable.Button>
                    ))}
                </fieldset>
                <Transcript exchanges={exchanges} />
            </div>
        </div>
    );
}
