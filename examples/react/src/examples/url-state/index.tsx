"use client";

import {
    Chart,
    type ChartAxisState,
    type ChartDocument,
    type ChartPointDatum,
    type CommandError,
    type HoverTarget,
    restoreCommands,
    type SeriesDescriptor,
    type Tick,
    useChartRef,
} from "@fragiola/charts-react";
import { useCallback, useEffect, useState } from "react";
import { Clickable } from "#/components/atoms/clickable";
import { CITY_IDS, demo } from "../_kit/data";
import { format } from "../_kit/format";
import { urlState } from "../_kit/url-state";
import { styles } from "./styles";

// The chart's state in the URL, as app code. Zoom, hide a city or select a point and the
// address follows (its hash here, so the page's own query is left alone); open that address, or
// reload, and the chart is back where it was. Reading is the careful half: a URL is untrusted
// input, so `_kit/url-state.ts` parses it loosely, the library's `restoreCommands` turns it into
// commands, and `dispatch` validates them. A link that asks for something the chart cannot do
// is refused as a whole, with the reason as data, and the chart stays as it was.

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

/** The commits this example runs from a link: tagged, so a listener can tell them apart. */
const URL_META = { source: "url" } as const;

/** Two links someone might send: one the chart can follow, one it cannot. */
const SHARED_LINK = `view=day:${Date.UTC(2025, 5, 1)}~${Date.UTC(2025, 8, 1)}&hidden=porto&select=lisbon.200`;
const BROKEN_LINK = `view=day:${Date.UTC(2025, 5, 1)}~${Date.UTC(2025, 8, 1)}&select=madrid.12`;

export default function UrlState() {
    const [data] = useState(demo.temperatures);
    const chart = useChartRef();
    const model = chart.current?.model;
    const [link, setLink] = useState("");
    const [refusal, setRefusal] = useState<CommandError | null>(null);

    /** Takes the chart to what a query string asks for, or says why it cannot. */
    const restore = useCallback(
        (search: string) => {
            if (!model) return;
            const commands = restoreCommands(
                model.get("chart-state"),
                urlState.decode(search),
            );
            if (commands.length === 0) return setRefusal(null);
            // one batch: all of the link applies, or none of it
            const result = model.dispatch(
                { command: "batch", payload: { commands } },
                { meta: URL_META },
            );
            setRefusal(result.ok ? null : result.error);
        },
        [model],
    );

    useEffect(() => {
        if (!model) return;
        const fromAddress = () => restore(window.location.hash.slice(1));
        fromAddress();
        window.addEventListener("hashchange", fromAddress);
        // each finished commit is written to the address: a gesture's steps are skipped
        const stop = model.subscribe((event) => {
            if (event.transient) return;
            const search = urlState.encode(event.after);
            setLink(search);
            // a change the person made answers the last refusal
            if (event.meta.source !== URL_META.source) setRefusal(null);
            // replaced, not pushed: the page's back button stays the page's
            window.history.replaceState(
                null,
                "",
                `${window.location.pathname}${window.location.search}${search ? `#${search}` : ""}`,
            );
        });
        setLink(urlState.encode(model.get("chart-state")));
        return () => {
            window.removeEventListener("hashchange", fromAddress);
            stop();
        };
    }, [model, restore]);

    return (
        <div className={styles.layout}>
            <div className={styles.bar}>
                <Clickable.Button
                    variant="outline"
                    size="sm"
                    onClick={() => restore(SHARED_LINK)}
                >
                    Open a shared link
                </Clickable.Button>
                <Clickable.Button
                    variant="outline"
                    size="sm"
                    onClick={() => restore(BROKEN_LINK)}
                >
                    Open a broken link
                </Clickable.Button>
                <Clickable.Button
                    variant="outline"
                    size="sm"
                    onClick={() => restore("")}
                >
                    Clear
                </Clickable.Button>
            </div>
            <output data-testid="link" className={styles.link}>
                {link
                    ? `#${link}`
                    : "Nothing to share yet: zoom, hide a city or select a point"}
            </output>
            {refusal ? (
                <p
                    role="alert"
                    data-testid="refusal"
                    className={styles.refusal}
                >
                    The link was refused, and nothing changed: {refusal.code}
                    {refusal.path ? ` at ${refusal.path}` : ""}.{" "}
                    {refusal.message}
                </p>
            ) : null}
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
        </div>
    );
}
