import { Component, signal } from "@angular/core";
import { CHART } from "@fragiola/charts-angular";
import { chartFormat } from "@fragiola/charts-angular/format";
import { Button } from "#/components/atoms/clickable";
import { demo } from "../_kit/data";
import { OnlyButton } from "./only-button";
import { series } from "./plans";
import { ShowAll } from "./show-all";
import { styles } from "./styles";
import { ValueAtPointer } from "./value-at-pointer";

// A legend that does more than list. It sits beside the chart (a legend is a `div`: put it
// anywhere inside the root), each entry shows its series' value at the pointer's week
// (`injectChartHoverPoints`), pointing at an entry brings its line forward, and "Only" leaves one
// series on screen with a single batch of commands. The toggle, its `aria-pressed` and
// `data-hidden` are the part's, and so are the swatch and the name inside it
// (`[chartLegendMarker]`, `[chartLegendLabel]`: the series' id); their look, the value and the
// extra buttons are the app's.

const numbers = chartFormat({ locale: "en" });
const insets = { top: 16, bottom: 44 };

@Component({
    selector: "app-custom-legend",
    imports: [CHART, Button, OnlyButton, ShowAll, ValueAtPointer],
    template: `
        <figure [class]="styles.figure">
            <figcaption [class]="styles.caption">
                Active users per week by plan, first half of 2025
            </figcaption>
            <div
                chartRoot
                [rows]="rows"
                [series]="series"
                timeZone="UTC"
                [format]="numbers"
                [insets]="insets"
                data-testid="chart"
                [class]="styles.root"
            >
                <div [class]="styles.frame">
                    <svg
                        chartPlot
                        aria-label="Active users per week on the Free, Team and Business plans"
                        aria-roledescription="line chart"
                        [class]="styles.plot"
                    >
                        <svg:g chartGridlines axisId="y" [lineClass]="styles.gridline" />
                        <svg:g chartSeries>
                            <!-- every line but the active entry's is dimmed -->
                            <svg:g
                                *chartSeriesTemplate="let view"
                                [class]="styles.series(active() !== null && active() !== view.seriesId)"
                            >
                                <svg:path chartLine />
                            </svg:g>
                        </svg:g>
                        <svg:g chartAxis axisId="x" [class]="styles.axis" />
                        <svg:g chartAxis axisId="y" [class]="styles.axis" />
                        <svg:g chartCrosshair scope="axis" [class]="styles.crosshair" />
                        <svg:rect chartFocusIndicator [class]="styles.focusIndicator" />
                        <svg:circle chartFocusIndicator r="6" [class]="styles.focusIndicator" />
                    </svg>
                </div>
                <div [class]="styles.side">
                    <div chartLegend role="group" aria-label="Plans" [class]="styles.legend">
                        <div *chartLegendTemplate="let one" [class]="styles.entry">
                            <button
                                [chartLegendItem]="one.id"
                                [class]="styles.item"
                                (pointerenter)="active.set(one.id)"
                                (pointerleave)="active.set(null)"
                                (focus)="active.set(one.id)"
                                (blur)="active.set(null)"
                            >
                                <span chartLegendMarker [class]="styles.swatch"></span>
                                <span chartLegendLabel [class]="styles.name"></span>
                                <span appValueAtPointer [seriesId]="one.id"></span>
                            </button>
                            <button
                                kitButton
                                variant="ghost"
                                size="sm"
                                [appOnlyButton]="one.id"
                                [attr.aria-label]="'Show only ' + one.id"
                            >Only</button>
                        </div>
                    </div>
                    <button kitButton variant="outline" size="sm" appShowAll>Show all</button>
                </div>
            </div>
        </figure>
    `,
})
export default class CustomLegend {
    protected readonly styles = styles;
    protected readonly series = series;
    protected readonly numbers = numbers;
    protected readonly insets = insets;
    protected readonly rows = demo.usersRows();
    /** the entry under the pointer or with the focus: its line comes forward */
    protected readonly active = signal<string | null>(null);
}
