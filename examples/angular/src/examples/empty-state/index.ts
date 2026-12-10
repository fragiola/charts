import { Component, signal } from "@angular/core";
import { CHART } from "@fragiola/charts-angular";
import { chartFormat } from "@fragiola/charts-angular/format";
import { styles } from "./styles";

// A chart whose rows come and go. With no rows it is an empty chart, not an error: `chartEmpty`
// renders the app's message over the plot while no series has a point. When the rows arrive the
// same root draws them: nothing is remounted, and nothing here is configured twice.

const tickets = [
    { day: "Mon", tickets: 14 },
    { day: "Tue", tickets: 22 },
    { day: "Wed", tickets: 17 },
    { day: "Thu", tickets: 25 },
    { day: "Fri", tickets: 11 },
];
const none: typeof tickets = [];
const series = [{ kind: "bar", x: "day", y: "tickets" }] as const;
const format = chartFormat({ locale: "en" });

@Component({
    selector: "app-empty-state",
    imports: [CHART],
    template: `
        <figure [class]="styles.figure">
            <div [class]="styles.header">
                <figcaption [class]="styles.caption">Support tickets opened this week</figcaption>
                <button type="button" (click)="loaded.set(!loaded())" [class]="styles.button">{{ loaded() ? "Clear the data" : "Load the data" }}</button>
            </div>
            <div
                chartRoot
                [rows]="loaded() ? tickets : none"
                [series]="series"
                [format]="format"
                [class]="styles.root"
            >
                <svg
                    chartPlot
                    aria-label="Support tickets opened per day this week"
                    aria-roledescription="bar chart"
                    [class]="styles.plot"
                >
                    <svg:g chartGridlines axisId="y" [lineClass]="styles.gridline" />
                    <svg:g chartSeries [class]="styles.series" />
                    <svg:g chartAxis axisId="x" [class]="styles.axis" />
                    <svg:g chartAxis axisId="y" [class]="styles.axis" />
                    <svg:rect chartFocusIndicator [class]="styles.focusIndicator" />
                    <svg:circle chartFocusIndicator r="6" [class]="styles.focusIndicator" />
                </svg>
                <div chartEmpty [class]="styles.empty">No tickets to show yet</div>
                <div chartTooltip data-testid="tooltip" [class]="styles.tooltip"></div>
            </div>
        </figure>
    `,
})
export default class EmptyState {
    protected readonly styles = styles;
    protected readonly loaded = signal(true);
    protected readonly tickets = tickets;
    protected readonly none = none;
    protected readonly series = series;
    protected readonly format = format;
}
