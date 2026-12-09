"use client";

import {
    type ChartAxisState,
    type HoverTarget,
    type SeriesDescriptor,
    type Tick,
    useChart,
    useChartLegendItem,
} from "@fragiola/charts-react";
import { useState } from "react";
import { Clickable } from "#/components/atoms/clickable";
import { format } from "../_kit/format";
import { Chart, DOCUMENT, finance, NAMES, type Types } from "./chart";
import { styles } from "./styles";
import { type Typo, typos } from "./typos";

// Typed ids. `chart.ts` declares the series and axis ids once and binds them to the `Chart`
// namespace with `typedChart`; from there a typo in a part's prop, a hook's argument or a
// command's payload does not compile. `typos.ts` holds three of them, each under a
// `@ts-expect-error`, and the button runs them to show what the same mistake costs without the
// types: an answer at run time, in a chart that is already on screen. Change `"amount"` to
// `"amuont"` in this file to see the compiler say it first.

const INSETS = { top: 40, bottom: 32, start: 48, end: 16 };

const monthTick = (tick: Tick, axis: ChartAxisState<Types>) => (
    <Chart.AxisTick tick={tick}>
        <line y2={5} className={styles.tickMark} />
        <text y={20} textAnchor="middle" className={styles.tickLabel}>
            {format.tick(tick.value, axis.interval)}
        </text>
    </Chart.AxisTick>
);

const amountTick = (tick: Tick) => (
    <Chart.AxisTick tick={tick}>
        <text x={-8} dy="0.32em" textAnchor="end" className={styles.tickLabel}>
            {format.number(tick.value)}
        </text>
    </Chart.AxisTick>
);

const drawLine = () => <Chart.Line className={styles.line} />;

// `target.seriesId` is "revenue" | "cost": the record needs no fallback
const tooltipContent = (target: HoverTarget<Types>) => (
    <>
        <span className={styles.tooltipSeries(target.seriesId)}>
            {NAMES[target.seriesId]}
        </span>
        <span className={styles.tooltipValue}>
            {format.number(target.y)} thousand
        </span>
    </>
);

const legendItem = (series: SeriesDescriptor<Types>) => (
    <Chart.LegendItem seriesId={series.id} className={styles.legendItem}>
        <span aria-hidden="true" className={styles.swatch(series.id)} />
        {NAMES[series.id]}
    </Chart.LegendItem>
);

/** A hook with the registry: its argument is checked, and so is the command's payload. */
function CostSwitch() {
    const { model } = useChart<Types>();
    const { state } = useChartLegendItem<Types>("cost");
    return (
        <Clickable.Button
            variant="outline"
            size="sm"
            aria-pressed={!state.hidden}
            onClick={() => model.run("series.toggle", { seriesId: "cost" })}
        >
            Compare with cost
        </Clickable.Button>
    );
}

/** Runs the three typos and lists what the model answered to each. */
function Typos() {
    const { model } = useChart<Types>();
    const [answers, setAnswers] = useState<readonly Typo[]>([]);
    return (
        <div className={styles.typos}>
            <Clickable.Button
                variant="outline"
                size="sm"
                onClick={() => setAnswers(typos(model))}
            >
                Run three typos the compiler refuses
            </Clickable.Button>
            <ul data-testid="typos" className={styles.typoList}>
                {answers.map((typo) => (
                    <li key={typo.code} className={styles.typo}>
                        <code className={styles.code}>{typo.code}</code>
                        <span className={styles.answer}>{typo.answer}</span>
                    </li>
                ))}
            </ul>
        </div>
    );
}

export default function TypedIds() {
    const [data] = useState(finance);
    return (
        <div className={styles.layout}>
            <Chart.Root
                document={DOCUMENT}
                data={data}
                zoomAxisId="month"
                insets={INSETS}
                data-testid="chart"
                className={styles.root}
            >
                <div className={styles.bar}>
                    <CostSwitch />
                </div>
                <div className={styles.frame}>
                    <Chart.Plot
                        aria-label="Revenue and cost per month in 2025, thousands of dollars"
                        aria-roledescription="line chart"
                        className={styles.plot}
                    >
                        <Chart.Gridlines
                            axisId="amount"
                            lineClassName={styles.gridline}
                        />
                        <Chart.Series itemClassName={styles.series}>
                            {drawLine}
                        </Chart.Series>
                        <Chart.Axis axisId="month">
                            <Chart.AxisTicks>{monthTick}</Chart.AxisTicks>
                        </Chart.Axis>
                        <Chart.Axis axisId="amount">
                            <Chart.AxisTicks>{amountTick}</Chart.AxisTicks>
                        </Chart.Axis>
                        <Chart.Crosshair>
                            <Chart.CrosshairLine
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
                        data-testid="tooltip"
                        offset={12}
                        className={styles.tooltip}
                    >
                        {tooltipContent}
                    </Chart.Tooltip>
                    <Chart.Legend
                        role="group"
                        aria-label="Series"
                        className={styles.legend}
                    >
                        {legendItem}
                    </Chart.Legend>
                </div>
                <Typos />
            </Chart.Root>
        </div>
    );
}
