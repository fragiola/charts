import { Component, computed, signal } from "@angular/core";
import { CHART, type ChartDocument } from "@fragiola/charts-angular";
import { SEGMENTED_CONTROL } from "#/components/ui/segmented-control";
import { demo } from "../_kit/data";
import { format } from "../_kit/format";
import { SeriesBars } from "./series-bars";
import { styles } from "./styles";

// Bars on a band axis: the months are its categories, and the axis' `barMode` says whether the
// three series sit side by side or on top of each other. Click a bar to select it (Shift adds),
// click the background to clear; hover and selection reach the bars as `data-*` state.

type BarMode = "grouped" | "stacked";

const NAMES: Record<string, string> = {
    core: "Core",
    cloud: "Cloud",
    support: "Support",
};

function documentOf(
    months: readonly string[],
    barMode: BarMode,
): ChartDocument {
    return {
        version: 1,
        axes: [
            {
                id: "month",
                dimension: "x",
                scale: "band",
                categories: months,
                barMode,
            },
            { id: "revenue", dimension: "y", scale: "linear", nice: true },
        ],
        series: Object.keys(NAMES).map((id) => ({
            id,
            kind: "bar" as const,
            xAxisId: "month",
            yAxisId: "revenue",
        })),
    };
}

const INSETS = { top: 40, bottom: 32, start: 48, end: 16 };

@Component({
    selector: "app-selectable-bars",
    imports: [CHART, SEGMENTED_CONTROL, SeriesBars],
    template: `
        <figure [class]="styles.figure">
            <div [class]="styles.header">
                <figcaption [class]="styles.caption">
                    Revenue by product line in 2025, thousands of dollars
                </figcaption>
                <div kitSegmentedControl aria-label="Bars" [value]="mode()" (valueChange)="setMode($event)">
                    <button kitSegmentedControlItem value="stacked">Stacked</button>
                    <button kitSegmentedControlItem value="grouped">Grouped</button>
                </div>
            </div>
            <!-- another document is another chart: it also drops the selection with the mode -->
            <div
                chartRoot
                [document]="document()"
                [data]="data"
                [insets]="insets"
                data-testid="chart"
                [attr.data-bar-mode]="mode()"
                [class]="styles.root"
            >
                <svg
                    chartPlot
                    aria-label="Revenue by month for the Core, Cloud and Support lines in 2025"
                    aria-roledescription="bar chart"
                    [class]="styles.plot"
                >
                    <svg:g chartGridlines axisId="revenue" [lineClass]="styles.gridline" />
                    <svg:g chartSeries>
                        <svg:g *chartSeriesTemplate appSeriesBars />
                    </svg:g>
                    <svg:g chartAxis axisId="month">
                        <svg:line chartAxisLine [class]="styles.axisLine" />
                        <!-- a band axis' tick value is its category's index -->
                        <svg:g *chartAxisTicks="let tick" [chartAxisTick]="tick">
                            <svg:text y="20" text-anchor="middle" [class]="styles.tickLabel">{{ format.month(tick.value) }}</svg:text>
                        </svg:g>
                    </svg:g>
                    <svg:g chartAxis axisId="revenue">
                        <svg:g *chartAxisTicks="let tick" [chartAxisTick]="tick">
                            <svg:text x="-8" dy="0.32em" text-anchor="end" [class]="styles.tickLabel">{{ format.number(tick.value) }}</svg:text>
                        </svg:g>
                    </svg:g>
                    <svg:rect chartFocusIndicator [class]="styles.focusIndicator" />
                    <svg:circle chartFocusIndicator r="6" [class]="styles.focusIndicator" />
                </svg>
                <div
                    chartTooltip
                    #tooltip="chartTooltip"
                    data-testid="tooltip"
                    align="end"
                    offset="12"
                    [class]="styles.tooltip"
                >
                    @if (tooltip.state(); as shown) {
                        <span [class]="styles.tooltipSeries(shown.target.seriesId)">{{ names[shown.target.seriesId] }}</span>
                        <span [class]="styles.tooltipValue">{{ format.month(shown.target.index) }}: \${{ format.number(shown.target.y) }}k</span>
                    }
                </div>
                <div chartLegend role="group" aria-label="Product lines" [class]="styles.legend">
                    <button
                        *chartLegendTemplate="let series"
                        [chartLegendItem]="series.id"
                        [class]="styles.legendItem"
                    >
                        <span aria-hidden="true" [class]="styles.swatch(series.id)"></span>
                        {{ names[series.id] }}
                    </button>
                </div>
            </div>
        </figure>
    `,
})
export default class SelectableBars {
    protected readonly styles = styles;
    protected readonly format = format;
    protected readonly names = NAMES;
    protected readonly insets = INSETS;
    private readonly revenue = demo.revenue();
    protected readonly data = this.revenue.data;
    protected readonly mode = signal<BarMode>("stacked");
    protected readonly document = computed(() =>
        documentOf(this.revenue.months, this.mode()),
    );

    protected setMode(value: string | null) {
        if (value) this.mode.set(value as BarMode);
    }
}
