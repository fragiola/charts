import { Component } from "@angular/core";
import {
    CHART,
    type ChartCrosshairState,
    type ChartSeriesState,
    type ChartTypes,
} from "@fragiola/charts-angular";
import { Button } from "#/components/atoms/clickable";
import { format } from "../_kit/format";
import { DOCUMENT, finance, NAMES, type Types } from "./chart";
import { CostSwitch } from "./cost-switch";
import { styles } from "./styles";
import { TypoList } from "./typo-list";

// Typed ids. `chart.ts` declares the series and axis ids once; the root takes them from its
// `document` (a `ChartDocument<Types>`), and an injection function takes them as its type
// argument: from there a typo in the root's inputs, an injection function's argument or a
// command's payload does not compile under `ngc`. `typos.ts` holds three of them, each under a
// `@ts-expect-error`, and the button runs them to show what the same mistake costs without the
// types: an answer at run time, in a chart that is already on screen. Change `zoomAxisId="month"`
// to `"mnth"` in this file to see the compiler say it first.

const INSETS = { top: 40, bottom: 32, start: 48, end: 16 };

/**
 * A part's state names a series of this chart: one of the registry's. (The parts and their item
 * templates take the root's types only through the root; their own state is typed by the base
 * registry.)
 */
const ofChart = (seriesId: string) => seriesId as Types["seriesId"];

@Component({
    selector: "app-typed-ids",
    imports: [CHART, Button, CostSwitch, TypoList],
    template: `
        <div [class]="styles.layout">
            <div
                chartRoot
                [document]="document"
                [data]="data"
                zoomAxisId="month"
                [insets]="insets"
                data-testid="chart"
                [class]="styles.root"
            >
                <div [class]="styles.bar">
                    <button kitButton appCostSwitch variant="outline" size="sm">Compare with cost</button>
                </div>
                <div [class]="styles.frame">
                    <svg
                        chartPlot
                        aria-label="Revenue and cost per month in 2025, thousands of dollars"
                        aria-roledescription="line chart"
                        [class]="styles.plot"
                    >
                        <svg:g chartGridlines axisId="amount" [lineClass]="styles.gridline" />
                        <svg:g chartSeries>
                            <svg:path *chartSeriesTemplate chartLine #line="chartLine" [class]="lineClass(line.state())" />
                        </svg:g>
                        <svg:g chartAxis axisId="month">
                            <svg:g *chartAxisTicks="let tick; let axis = axis" [chartAxisTick]="tick">
                                <svg:line y2="5" [class]="styles.tickMark" />
                                <svg:text y="20" text-anchor="middle" [class]="styles.tickLabel">{{ format.tick(tick.value, axis.interval) }}</svg:text>
                            </svg:g>
                        </svg:g>
                        <svg:g chartAxis axisId="amount">
                            <svg:g *chartAxisTicks="let tick" [chartAxisTick]="tick">
                                <svg:text x="-8" dy="0.32em" text-anchor="end" [class]="styles.tickLabel">{{ format.number(tick.value) }}</svg:text>
                            </svg:g>
                        </svg:g>
                        <svg:g chartCrosshair #crosshair="chartCrosshair">
                            @if (crosshair.state(); as shown) {
                                <svg:line chartCrosshairLine [class]="styles.crosshairLine" />
                                <svg:circle chartCrosshairMarker [class]="markerClass(shown)" />
                            }
                        </svg:g>
                        <svg:rect chartFocusIndicator [class]="styles.focusIndicator" />
                        <svg:circle chartFocusIndicator r="6" [class]="styles.focusIndicator" />
                    </svg>
                    <div chartTooltip #tooltip="chartTooltip" data-testid="tooltip" offset="12" [class]="styles.tooltip">
                        @if (tooltip.state(); as shown) {
                            <span [class]="styles.tooltipSeries(ofChart(shown.target.seriesId))">{{ names[ofChart(shown.target.seriesId)] }}</span>
                            <span [class]="styles.tooltipValue">{{ format.number(shown.target.y) }} thousand</span>
                        }
                    </div>
                    <div chartLegend role="group" aria-label="Series" [class]="styles.legend">
                        <button *chartLegendTemplate="let series" [chartLegendItem]="series.id" [class]="styles.legendItem">
                            <span aria-hidden="true" [class]="styles.swatch(ofChart(series.id))"></span>
                            {{ names[ofChart(series.id)] }}
                        </button>
                    </div>
                </div>
                <app-typo-list />
            </div>
        </div>
    `,
})
export default class TypedIds {
    protected readonly styles = styles;
    protected readonly format = format;
    protected readonly names = NAMES;
    protected readonly document = DOCUMENT;
    protected readonly insets = INSETS;
    protected readonly data = finance();
    protected readonly ofChart = ofChart;

    // the series' colour, from the line's state, and the line's own look
    protected lineClass(state: ChartSeriesState<ChartTypes>) {
        return `${styles.series(state as ChartSeriesState<Types>)} ${styles.line}`;
    }

    protected markerClass(state: ChartCrosshairState<ChartTypes>) {
        return styles.crosshairMarker(state as ChartCrosshairState<Types>);
    }
}
