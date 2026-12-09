"use client";

import {
    Chart,
    type ChartState,
    pointsInBrush,
    useChart,
    useChartSelector,
} from "@fragiola/charts-react";
import { chartFormat } from "@fragiola/charts-react/format";
import { useEffect, useState } from "react";
import { Clickable } from "#/components/atoms/clickable";
import { demo } from "../_kit/data";
import { format } from "../_kit/format";
import { styles } from "./styles";

// Brushing selects. A drag draws a rectangle over both axes (`dragAction="brush"` and
// `brushAxisIds`), and the app turns what it holds into the selection: `pointsInBrush` lists the
// points inside, and `selection.set` makes them the selection, so the points carry
// `data-selected` and an undo stack or a URL writer sees an ordinary command. The brush itself
// only marks the region; the selection is the app's choice. Escape clears the brush and keeps
// the selection; the button clears both.

const series = [{ kind: "scatter", x: "height", y: "weight" }] as const;
const brushAxes = ["x", "y"];
const chartValues = chartFormat({ locale: "en" });

const brushOf = (state: ChartState) => state.brush;
const selectedCount = (state: ChartState) => state.selection.length;

/** Selects the brushed points while there is a brush, and says how many are selected. */
function BrushSelection() {
    const { model, data } = useChart();
    const brush = useChartSelector(brushOf);
    const count = useChartSelector(selectedCount);

    // after a render, never inside a model listener: one `selection.set` per brush change
    useEffect(() => {
        if (!brush) return;
        model.run("selection.set", {
            points: pointsInBrush(model.get("chart-state"), data, brush),
        });
    }, [brush, model, data]);

    return (
        <div className={styles.bar}>
            <output data-testid="selected" className={styles.count}>
                {count === 0
                    ? "Drag over the points to select them"
                    : `${format.number(count)} people selected`}
            </output>
            <Clickable.Button
                variant="outline"
                size="sm"
                disabled={count === 0 && !brush}
                onClick={() =>
                    model.run("batch", {
                        commands: [
                            { command: "brush.clear" },
                            { command: "selection.clear" },
                        ],
                    })
                }
            >
                Clear the selection
            </Clickable.Button>
        </div>
    );
}

export default function BrushSelect() {
    const [rows] = useState(() => demo.measurements(160));
    return (
        <figure className={styles.figure}>
            <figcaption className={styles.caption}>
                Height (cm) and weight (kg) of 160 people
            </figcaption>
            <Chart.Root
                rows={rows}
                series={series}
                format={chartValues}
                dragAction="brush"
                brushAxisIds={brushAxes}
                data-testid="chart"
                className={styles.root}
            >
                {/* inside the root, where `useChart` finds the model */}
                <BrushSelection />
                <div className={styles.frame}>
                    <Chart.Plot
                        aria-label="Weight against height for 160 people"
                        aria-roledescription="scatter plot"
                        className={styles.plot}
                    >
                        <Chart.Gridlines
                            axisId="x"
                            lineClassName={styles.gridline}
                        />
                        <Chart.Gridlines
                            axisId="y"
                            lineClassName={styles.gridline}
                        />
                        <Chart.Series className={styles.series} />
                        <Chart.Axis axisId="x" className={styles.axis} />
                        <Chart.Axis axisId="y" className={styles.axis} />
                        <Chart.Brush className={styles.brush} />
                        <Chart.FocusIndicator
                            r={6}
                            className={styles.focusIndicator}
                        />
                    </Chart.Plot>
                </div>
            </Chart.Root>
        </figure>
    );
}
