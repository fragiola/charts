"use client";

import {
    Chart,
    type ChartSeriesState,
    type SeriesDescriptor,
    useChart,
    useChartHoverPoints,
} from "@fragiola/charts-react";
import { chartFormat } from "@fragiola/charts-react/format";
import { useState } from "react";
import { Clickable } from "#/components/atoms/clickable";
import { demo } from "../_kit/data";
import { format } from "../_kit/format";
import { styles } from "./styles";

// A legend that does more than list. It sits beside the chart (a legend is a `div`: put it
// anywhere inside the root), each entry shows its series' value at the pointer's week
// (`useChartHoverPoints`), pointing at an entry brings its line forward, and "Only" leaves one
// series on screen with a single batch of commands. The toggle, its `aria-pressed` and
// `data-hidden` are the part's, and so are the swatch and the name inside it
// (`Chart.LegendMarker`, `Chart.LegendLabel`: the series' id); their look, the value and the extra
// buttons are the app's.

const series = [
    { kind: "line", x: "week", y: "Free" },
    { kind: "line", x: "week", y: "Team" },
    { kind: "line", x: "week", y: "Business" },
] as const;
const IDS = series.map((one) => one.y);
const numbers = chartFormat({ locale: "en" });
const insets = { top: 16, bottom: 44 };

/** A series' value at the pointer's week; a dash while nothing is hovered or it is hidden. */
function ValueAtPointer(props: { seriesId: string }) {
    const point = useChartHoverPoints().find(
        (one) => one.seriesId === props.seriesId,
    );
    return (
        <span className={styles.value}>
            {point ? format.number(point.y) : "–"}
        </span>
    );
}

/** Shows one series and hides the others, as one step: a batch applies all of it or nothing. */
function OnlyButton(props: { seriesId: string }) {
    const { model } = useChart();
    return (
        <Clickable.Button
            variant="ghost"
            size="sm"
            aria-label={`Show only ${props.seriesId}`}
            onClick={() =>
                model.run("batch", {
                    commands: IDS.map((seriesId) => ({
                        command:
                            seriesId === props.seriesId
                                ? ("series.show" as const)
                                : ("series.hide" as const),
                        payload: { seriesId },
                    })),
                })
            }
        >
            Only
        </Clickable.Button>
    );
}

function ShowAll() {
    const { model } = useChart();
    return (
        <Clickable.Button
            variant="outline"
            size="sm"
            onClick={() =>
                model.run("batch", {
                    commands: IDS.map((seriesId) => ({
                        command: "series.show" as const,
                        payload: { seriesId },
                    })),
                })
            }
        >
            Show all
        </Clickable.Button>
    );
}

export default function CustomLegend() {
    const [rows] = useState(demo.usersRows);
    /** the entry under the pointer or with the focus: its line comes forward */
    const [active, setActive] = useState<string | null>(null);
    const [itemOf] = useState(() => (one: SeriesDescriptor) => (
        <div className={styles.entry}>
            <Chart.LegendItem
                seriesId={one.id}
                className={styles.item}
                onPointerEnter={() => setActive(one.id)}
                onPointerLeave={() => setActive(null)}
                onFocus={() => setActive(one.id)}
                onBlur={() => setActive(null)}
            >
                <Chart.LegendMarker className={styles.swatch} />
                <Chart.LegendLabel className={styles.name} />
                <ValueAtPointer seriesId={one.id} />
            </Chart.LegendItem>
            <OnlyButton seriesId={one.id} />
        </div>
    ));
    const seriesClass = (state: ChartSeriesState) =>
        styles.series(active !== null && active !== state.seriesId);
    return (
        <figure className={styles.figure}>
            <figcaption className={styles.caption}>
                Active users per week by plan, first half of 2025
            </figcaption>
            <Chart.Root
                rows={rows}
                series={series}
                timeZone="UTC"
                format={numbers}
                insets={insets}
                data-testid="chart"
                className={styles.root}
            >
                <div className={styles.frame}>
                    <Chart.Plot
                        aria-label="Active users per week on the Free, Team and Business plans"
                        aria-roledescription="line chart"
                        className={styles.plot}
                    >
                        <Chart.Gridlines
                            axisId="y"
                            lineClassName={styles.gridline}
                        />
                        <Chart.Series itemClassName={seriesClass} />
                        <Chart.Axis axisId="x" className={styles.axis} />
                        <Chart.Axis axisId="y" className={styles.axis} />
                        <Chart.Crosshair
                            scope="axis"
                            className={styles.crosshair}
                        />
                        <Chart.FocusIndicator
                            r={6}
                            className={styles.focusIndicator}
                        />
                    </Chart.Plot>
                </div>
                <div className={styles.side}>
                    <Chart.Legend
                        role="group"
                        aria-label="Plans"
                        className={styles.legend}
                    >
                        {itemOf}
                    </Chart.Legend>
                    <ShowAll />
                </div>
            </Chart.Root>
        </figure>
    );
}
