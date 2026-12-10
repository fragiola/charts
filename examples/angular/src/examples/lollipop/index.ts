import { Component } from "@angular/core";
import { CHART } from "@fragiola/charts-angular";
import { chartFormat } from "@fragiola/charts-angular/format";
import { styles } from "./styles";

// A lollipop: a `rule` series stands from the value axis' zero to each value, one stem per
// category. With no template, `chartSeries` draws a rule series as its `*chartRules` under its
// `*chartPoints` (a head at each value end), so the stems and the heads are styled by their
// `data-charts-part`. The value axis reaches zero, as a bar's does.

const languages = [
    { language: "TypeScript", share: 38 },
    { language: "Python", share: 31 },
    { language: "Go", share: 14 },
    { language: "Rust", share: 12 },
    { language: "Kotlin", share: 9 },
    { language: "Swift", share: 7 },
];
const series = [
    { kind: "rule", x: "language", y: "share", id: "Share" },
] as const;
const format = chartFormat({ locale: "en" });

@Component({
    selector: "app-lollipop",
    imports: [CHART],
    template: `
        <figure [class]="styles.figure">
            <figcaption [class]="styles.caption">Share of new projects by language, %</figcaption>
            <div
                chartRoot
                [rows]="languages"
                [series]="series"
                [format]="format"
                [class]="styles.root"
            >
                <svg
                    chartPlot
                    aria-label="Share of new projects by language, six languages"
                    aria-roledescription="lollipop chart"
                    [class]="styles.plot"
                >
                    <svg:g chartGridlines axisId="y" [lineClass]="styles.gridline" />
                    <svg:g chartSeries [class]="styles.series" />
                    <svg:g chartAxis axisId="x" [class]="styles.axis" />
                    <svg:g chartAxis axisId="y" [class]="styles.axis" />
                    <svg:rect chartFocusIndicator [class]="styles.focusIndicator" />
                    <svg:circle chartFocusIndicator r="7" [class]="styles.focusIndicator" />
                </svg>
                <div chartTooltip data-testid="tooltip" [class]="styles.tooltip"></div>
            </div>
        </figure>
    `,
})
export default class Lollipop {
    protected readonly styles = styles;
    protected readonly languages = languages;
    protected readonly series = series;
    protected readonly format = format;
}
