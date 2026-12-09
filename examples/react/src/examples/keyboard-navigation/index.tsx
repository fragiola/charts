"use client";

import {
    type AnnounceFormatter,
    type BarRect,
    Chart,
    type ChartAnnouncement,
    type ChartDocument,
    type KeymapEntry,
    type SeriesDescriptor,
    type Tick,
} from "@fragiola/charts-react";
import { useState } from "react";
import { announce } from "../_kit/announce";
import { demo } from "../_kit/data";
import { format } from "../_kit/format";
import { FocusPath } from "./focus-path";
import { KeysHelp } from "./keys-help";
import { styles } from "./styles";

// Structured navigation, made visible. The plot is one tab stop and the focus is model state
// with three levels: the chart, a series, a bar. The arrows walk a level, Enter goes in, Escape
// comes out, Up and Down change series at the same month. Under the chart, three things a
// sighted person normally never sees: where the focus is (read from the model), what a screen
// reader was just told (each record turned into this app's sentence), and the keys, listed from
// the engine's own keymap. The keymap is data: this example adds J and K to it, and the help
// shows them without being told. The buttons move the focus with the same commands the keys run.

const NAMES: Record<string, string> = {
    core: "Core",
    cloud: "Cloud",
    support: "Support",
};
const nameOf = (seriesId: string) => NAMES[seriesId] ?? seriesId;

function documentOf(months: readonly string[]): ChartDocument {
    return {
        version: 1,
        axes: [
            { id: "month", dimension: "x", scale: "band", categories: months },
            { id: "revenue", dimension: "y", scale: "linear", nice: true },
        ],
        series: Object.keys(NAMES).map((id) => ({
            id,
            kind: "bar" as const,
            xAxisId: "month",
            yAxisId: "revenue",
        })),
    };
}

const INSETS = { top: 40, bottom: 32, start: 48, end: 16 };

/** Past the last bar comes the first again, and Enter goes back to the bar Escape left. */
const NAVIGATION = { wrap: true, remember: true };

/** The default keys, plus J and K for next and previous: a stable function. */
const withLetters = (defaults: readonly KeymapEntry[]): KeymapEntry[] => [
    ...defaults,
    { key: "j", action: "next", command: { command: "focus.next" } },
    { key: "k", action: "previous", command: { command: "focus.previous" } },
];

/** The records are the library's, the sentences are the app's. */
const sentenceOf = announce.formatter({
    seriesName: nameOf,
    x: format.month,
    y: (value) => `${format.number(value)} thousand dollars`,
});

const drawBar = (bar: BarRect) => (
    <Chart.Bar bar={bar} className={styles.bar} />
);
const drawBars = () => <Chart.Bars>{drawBar}</Chart.Bars>;

// a band axis' tick value is its category's index
const monthTick = (tick: Tick) => (
    <Chart.AxisTick tick={tick}>
        <text y={20} textAnchor="middle" className={styles.tickLabel}>
            {format.month(tick.value)}
        </text>
    </Chart.AxisTick>
);

const revenueTick = (tick: Tick) => (
    <Chart.AxisTick tick={tick}>
        <text x={-8} dy="0.32em" textAnchor="end" className={styles.tickLabel}>
            {format.number(tick.value)}
        </text>
    </Chart.AxisTick>
);

const legendItem = (series: SeriesDescriptor) => (
    <Chart.LegendItem seriesId={series.id} className={styles.legendItem}>
        <span aria-hidden="true" className={styles.swatch(series.id)} />
        {nameOf(series.id)}
    </Chart.LegendItem>
);

export default function KeyboardNavigation() {
    const [{ data, months }] = useState(demo.revenue);
    const [document] = useState(() => documentOf(months));
    /** the last sentences, newest first: what the live region was given */
    const [heard, setHeard] = useState<readonly string[]>([]);
    // the root's live region calls this for each record, and says what it returns
    const [say] = useState<AnnounceFormatter>(
        () => (record: ChartAnnouncement) => {
            const sentence = sentenceOf(record);
            if (sentence)
                setHeard((before) => [sentence, ...before].slice(0, 4));
            return sentence;
        },
    );
    return (
        <Chart.Root
            document={document}
            data={data}
            insets={INSETS}
            navigation={NAVIGATION}
            keymap={withLetters}
            announce={say}
            className={styles.root}
        >
            <div data-testid="chart" className={styles.frame}>
                <Chart.Plot
                    aria-label="Revenue by month for the Core, Cloud and Support lines in 2025"
                    aria-roledescription="bar chart"
                    className={styles.plot}
                >
                    <Chart.Gridlines
                        axisId="revenue"
                        lineClassName={styles.gridline}
                    />
                    <Chart.Series itemClassName={styles.series}>
                        {drawBars}
                    </Chart.Series>
                    <Chart.Axis axisId="month">
                        <Chart.AxisLine className={styles.axisLine} />
                        <Chart.AxisTicks>{monthTick}</Chart.AxisTicks>
                    </Chart.Axis>
                    <Chart.Axis axisId="revenue">
                        <Chart.AxisTicks>{revenueTick}</Chart.AxisTicks>
                    </Chart.Axis>
                    <Chart.FocusIndicator
                        r={6}
                        data-testid="focus-indicator"
                        className={styles.focusIndicator}
                    />
                </Chart.Plot>
                <Chart.Legend
                    role="group"
                    aria-label="Product lines"
                    className={styles.legend}
                >
                    {legendItem}
                </Chart.Legend>
            </div>
            {/* inside the root, where the hooks find the model and the engine */}
            <FocusPath nameOf={nameOf} />
            <section aria-label="Announcements" className={styles.panel}>
                <p className={styles.panelTitle}>What a screen reader hears</p>
                <ol data-testid="heard" className={styles.heard}>
                    {heard.length === 0 ? (
                        <li className={styles.heardEmpty}>
                            Nothing yet: Tab to the chart and press an arrow.
                        </li>
                    ) : (
                        heard.map((sentence, index) => (
                            <li
                                // newest first: the position is the identity
                                // biome-ignore lint/suspicious/noArrayIndexKey: a log of repeated sentences
                                key={index}
                                className={styles.heardItem}
                            >
                                {sentence}
                            </li>
                        ))
                    )}
                </ol>
            </section>
            <KeysHelp />
        </Chart.Root>
    );
}
