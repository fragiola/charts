import { Component } from "@angular/core";
import { CHART } from "@fragiola/charts-angular";
import { chartFormat } from "@fragiola/charts-angular/format";
import { styles } from "./styles";

// A dumbbell: a `rule` series from each team's 2024 score (`base`) to its 2025 score (`x`, the
// field a horizontal rule measures). The string field is the series' `y`, so the rules stand
// sideways, one per team, top-down in the rows' order. `*chartPoints` draws the heads at the
// value ends, and `*chartPoints="let point; end: 'base'"` the ones at the base ends (hollow
// here). The tooltip writes both values; Up and Down walk the teams.

const teams = [
    { team: "Platform", before: 62, after: 78 },
    { team: "Payments", before: 71, after: 74 },
    { team: "Search", before: 55, after: 69 },
    { team: "Mobile", before: 80, after: 72 },
    { team: "Support", before: 48, after: 66 },
];
const series = [
    { kind: "rule", x: "after", base: "before", y: "team", id: "Score" },
] as const;
const format = chartFormat({ locale: "en" });
/** room for the team names at the start */
const insets = { start: 80 };
/** the score axis from 40 to 90: no head sits on the plot's edge */
const axes = { x: { extent: [40, 90] } } as const;

@Component({
    selector: "app-dumbbell",
    imports: [CHART],
    template: `
        <figure [class]="styles.figure">
            <figcaption [class]="styles.caption">Team satisfaction score, 2024 to 2025</figcaption>
            <div
                chartRoot
                [rows]="teams"
                [series]="series"
                [format]="format"
                [insets]="insets"
                [axes]="axes"
                [height]="300"
                [class]="styles.root"
            >
                <svg
                    chartPlot
                    aria-label="Team satisfaction score from 2024 to 2025, five teams"
                    aria-roledescription="dumbbell chart"
                    [class]="styles.plot"
                >
                    <svg:g chartGridlines axisId="x" [lineClass]="styles.gridline" />
                    <svg:g chartSeries [class]="styles.series">
                        <ng-template chartSeriesTemplate>
                            <svg:path *chartRules="let rule" [chartRule]="rule" />
                            <svg:circle
                                *chartPoints="let point; end: 'base'"
                                [chartPoint]="point"
                                [class]="styles.basePoint"
                            />
                            <svg:circle *chartPoints="let point" [chartPoint]="point" />
                        </ng-template>
                    </svg:g>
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
export default class Dumbbell {
    protected readonly styles = styles;
    protected readonly teams = teams;
    protected readonly series = series;
    protected readonly format = format;
    protected readonly insets = insets;
    protected readonly axes = axes;
}
