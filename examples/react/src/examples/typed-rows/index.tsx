"use client";

import {
    type PointRef,
    type SeriesDescriptor,
    useChart,
    useChartLegendItem,
} from "@fragiola/charts-react";
import { chartFormat } from "@fragiola/charts-react/format";
import { useState } from "react";
import { Clickable } from "#/components/atoms/clickable";
import { format } from "../_kit/format";
import { Chart, NAMES, SALES, SERIES, type Types } from "./chart";
import { styles } from "./styles";

// Typed ids on the rows path. A chart made from `rows` and `series` has ids too: each series is
// named after the field it measures and the axes are `x` and `y`. `chart.ts` reads them from
// the spec into the registry and binds it with `typedChart`, so a part's `seriesId`, a hook's
// argument, a controlled prop and a command's payload are checked like those of a chart made
// from a document. Change `"stores"` to `"store"` below and it does not compile; in `chart.ts`
// the series are checked against the rows' type (`defineSeries<Sale>()`) the same way.

const chartValues = chartFormat({ locale: "en" });
/** room for the legend over the plot */
const insets = { top: 40 };

const legendItem = (series: SeriesDescriptor<Types>) => (
    <Chart.LegendItem seriesId={series.id} className={styles.legendItem}>
        <Chart.LegendMarker className={styles.swatch(series.id)} />
        <Chart.LegendLabel>{NAMES[series.id]}</Chart.LegendLabel>
    </Chart.LegendItem>
);

/** A hook with the registry: its argument is checked, and so is the command's payload. */
function StoresSwitch() {
    const { model } = useChart<Types>();
    const { state } = useChartLegendItem<Types>("stores");
    return (
        <Clickable.Button
            variant="outline"
            size="sm"
            aria-pressed={!state.hidden}
            onClick={() => model.run("series.toggle", { seriesId: "stores" })}
        >
            Show the stores
        </Clickable.Button>
    );
}

export default function TypedRows() {
    // a controlled prop typed by the registry: `point.seriesId` is "online" | "stores"
    const [selection, setSelection] = useState<readonly PointRef<Types>[]>([]);
    const picked = selection[0];
    return (
        <figure className={styles.figure}>
            <figcaption className={styles.caption}>
                Sales per quarter of 2025, thousands of dollars
            </figcaption>
            <Chart.Root
                rows={SALES}
                series={SERIES}
                format={chartValues}
                insets={insets}
                selection={selection}
                onSelectionChange={setSelection}
                data-testid="chart"
                className={styles.root}
            >
                <div className={styles.bar}>
                    <StoresSwitch />
                    <output data-testid="picked" className={styles.picked}>
                        {picked
                            ? `${NAMES[picked.seriesId]}, ${SALES[picked.index]?.quarter}: ${format.number(SALES[picked.index]?.[picked.seriesId] ?? 0)} thousand`
                            : "Click a bar"}
                    </output>
                </div>
                <div className={styles.frame}>
                    <Chart.Plot
                        aria-label="Sales per quarter of 2025, online and in stores"
                        aria-roledescription="bar chart"
                        className={styles.plot}
                    >
                        <Chart.Gridlines
                            axisId="y"
                            lineClassName={styles.gridline}
                        />
                        <Chart.Series className={styles.series} />
                        <Chart.Axis axisId="x" className={styles.axis} />
                        <Chart.Axis axisId="y" className={styles.axis} />
                        <Chart.FocusIndicator
                            r={6}
                            className={styles.focusIndicator}
                        />
                    </Chart.Plot>
                    <Chart.Legend
                        role="group"
                        aria-label="Channels"
                        className={styles.legend}
                    >
                        {legendItem}
                    </Chart.Legend>
                </div>
            </Chart.Root>
        </figure>
    );
}
