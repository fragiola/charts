import { Component } from "@angular/core";
import { CHART } from "@fragiola/charts-angular";
import { chartFormat } from "@fragiola/charts-angular/format";
import { styles } from "./styles";

// Floating bars on a time axis: each task is a bar from its start (`base`) to its end (`x`, the
// field a horizontal bar measures). The string field is the series' `y`, so the tasks run down
// the chart, top-down in the rows' order. Both fields are dates, so the value axis is a time axis
// spanning the earliest start and the latest end. The tooltip writes the end and the start.

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
const tasks = [
    { task: "Research", start: day("2025-03-03"), end: day("2025-03-14") },
    { task: "Design", start: day("2025-03-10"), end: day("2025-03-28") },
    { task: "Build", start: day("2025-03-24"), end: day("2025-04-25") },
    { task: "Test", start: day("2025-04-14"), end: day("2025-05-02") },
    { task: "Launch", start: day("2025-05-01"), end: day("2025-05-09") },
];
const series = [
    { kind: "bar", x: "end", base: "start", y: "task", id: "Schedule" },
] as const;
const format = chartFormat({ locale: "en" });
/** room for the task names at the start, and for the two lines of a time axis' labels under it */
const insets = { start: 72, bottom: 44 };

@Component({
    selector: "app-range-bars",
    imports: [CHART],
    template: `
        <figure [class]="styles.figure">
            <figcaption [class]="styles.caption">Project schedule, spring 2025</figcaption>
            <div
                chartRoot
                [rows]="tasks"
                [series]="series"
                timeZone="UTC"
                [format]="format"
                [insets]="insets"
                [height]="300"
                [class]="styles.root"
            >
                <svg
                    chartPlot
                    aria-label="Project schedule: five tasks from March to May 2025"
                    aria-roledescription="range bar chart"
                    [class]="styles.plot"
                >
                    <svg:g chartGridlines axisId="x" [lineClass]="styles.gridline" />
                    <svg:g chartSeries [class]="styles.series" />
                    <svg:g chartAxis axisId="x" [class]="styles.axis" />
                    <svg:g chartAxis axisId="y" [class]="styles.axis" />
                    <svg:rect chartFocusIndicator [class]="styles.focusIndicator" />
                    <svg:circle chartFocusIndicator r="6" [class]="styles.focusIndicator" />
                </svg>
                <div chartTooltip data-testid="tooltip" [class]="styles.tooltip"></div>
            </div>
        </figure>
    `,
})
export default class RangeBars {
    protected readonly styles = styles;
    protected readonly tasks = tasks;
    protected readonly series = series;
    protected readonly format = format;
    protected readonly insets = insets;
}
