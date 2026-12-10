import { Component, computed, effect, signal } from "@angular/core";
import {
    CHART,
    type ChartDocument,
    type ChartSeriesState,
    injectChartRef,
} from "@fragiola/charts-angular";
import { Button } from "#/components/atoms/clickable";
import { CITY_IDS, demo } from "../_kit/data";
import { format } from "../_kit/format";
import { answer, type Exchange, keepOneVisible, REQUESTS } from "./assistant";
import { styles } from "./styles";
import { Transcript } from "./transcript";

// An assistant driving the chart by JSON. There is no network and no API key here: the
// "assistant" is a script (`assistant.ts`) that answers each request with the tool calls a model
// would write, mistakes included. Everything else is real. The tools are the model's own
// catalogue (`model.get("commands")`: names, descriptions, JSON Schemas); each call goes through
// `model.dispatch` as untrusted JSON; a call that is malformed, unknown or not allowed comes
// back as an error with a code and a path, never a throw, and the script's next call is its
// correction. A middleware is the permission boundary: this app never lets the last visible
// city be hidden, whoever asks.

const NAMES: Record<string, string> = { lisbon: "Lisbon", porto: "Porto" };

const DOCUMENT: ChartDocument = {
    version: 1,
    axes: [
        { id: "day", dimension: "x", scale: "time", timeZone: "UTC" },
        { id: "temperature", dimension: "y", scale: "linear", nice: true },
    ],
    series: CITY_IDS.map((id) => ({
        id,
        kind: "line" as const,
        xAxisId: "day",
        yAxisId: "temperature",
    })),
};

const INSETS = { top: 40, bottom: 32, start: 48, end: 16 };

@Component({
    selector: "app-assistant",
    imports: [CHART, Button, Transcript],
    template: `
        <div [class]="styles.layout">
            <div
                chartRoot
                [document]="document"
                [data]="data"
                [insets]="insets"
                [chartRef]="chart"
                data-testid="chart"
                [class]="styles.root"
            >
                <svg
                    chartPlot
                    aria-label="Daily mean temperature, Lisbon and Porto, 2025"
                    aria-roledescription="line chart"
                    [class]="styles.plot"
                >
                    <svg:g chartGridlines axisId="temperature" [lineClass]="styles.gridline" />
                    <svg:g chartSeries>
                        <!-- the series' colour, from the line's state -->
                        <svg:path
                            *chartSeriesTemplate
                            chartLine
                            #line="chartLine"
                            [class]="lineClass(line.state())"
                        />
                    </svg:g>
                    <svg:rect chartBrush [class]="styles.brush" />
                    <svg:g chartAxis axisId="day">
                        <svg:g *chartAxisTicks="let tick; let axis = axis" [chartAxisTick]="tick">
                            <svg:line y2="5" [class]="styles.tickMark" />
                            <svg:text y="20" text-anchor="middle" [class]="styles.tickLabel">{{ format.tick(tick.value, axis.interval) }}</svg:text>
                        </svg:g>
                    </svg:g>
                    <svg:g chartAxis axisId="temperature">
                        <svg:g *chartAxisTicks="let tick" [chartAxisTick]="tick">
                            <svg:text x="-8" dy="0.32em" text-anchor="end" [class]="styles.tickLabel">{{ format.number(tick.value) }}°</svg:text>
                        </svg:g>
                    </svg:g>
                    <svg:g chartSelectedPoints>
                        <svg:circle
                            *chartSelectedPointsTemplate="let point"
                            [chartPoint]="point"
                            [class]="styles.selectedPoint(point.seriesId)"
                        />
                    </svg:g>
                    <svg:g chartCrosshair #crosshair="chartCrosshair">
                        @if (crosshair.state(); as shown) {
                            <svg:line chartCrosshairLine [class]="styles.crosshairLine" />
                            <svg:circle chartCrosshairMarker [class]="styles.crosshairMarker(shown)" />
                        }
                    </svg:g>
                    <!-- one part, two elements: the series level's box and the point level's circle -->
                    <svg:rect chartFocusIndicator [class]="styles.focusIndicator" />
                    <svg:circle chartFocusIndicator r="6" [class]="styles.focusIndicator" />
                </svg>
                <div
                    chartTooltip
                    #tooltip="chartTooltip"
                    data-testid="tooltip"
                    offset="12"
                    [class]="styles.tooltip"
                >
                    @if (tooltip.state(); as shown) {
                        <span [class]="styles.tooltipSeries(shown.target.seriesId)">{{ names[shown.target.seriesId] }}</span>
                        <span [class]="styles.tooltipDay">{{ format.day(shown.target.x) }}</span>
                        <span [class]="styles.tooltipValue">{{ format.number(shown.target.y) }} °C</span>
                    }
                </div>
                <div chartLegend role="group" aria-label="Cities" [class]="styles.legend">
                    <button
                        *chartLegendTemplate="let series"
                        [chartLegendItem]="series.id"
                        [class]="styles.legendItem"
                    >
                        <span aria-hidden="true" [class]="styles.swatch(series.id)"></span>{{ names[series.id] }}
                    </button>
                </div>
            </div>
            <div [class]="styles.panel">
                <fieldset [class]="styles.requests">
                    <legend [class]="styles.requestsTitle">Ask the assistant{{ tools() }}</legend>
                    @for (request of requests; track request.prompt) {
                        <button kitButton variant="outline" size="sm" (click)="ask(request)">{{ request.prompt }}</button>
                    }
                </fieldset>
                <app-transcript [exchanges]="exchanges()" />
            </div>
        </div>
    `,
})
export default class Assistant {
    protected readonly styles = styles;
    /** The line's classes: its series' colour, read from its state, and its stroke. */
    protected lineClass(state: ChartSeriesState): string {
        return `${styles.series(state)} ${styles.line}`;
    }
    protected readonly format = format;
    protected readonly names = NAMES;
    protected readonly document = DOCUMENT;
    protected readonly insets = INSETS;
    protected readonly requests = REQUESTS;
    protected readonly data = demo.temperatures();
    protected readonly chart = injectChartRef();
    protected readonly exchanges = signal<readonly Exchange[]>([]);
    protected readonly tools = computed(() => {
        const model = this.chart.current?.model;
        return model
            ? ` (it has ${model.get("commands").length} tools, from the model's catalogue)`
            : "";
    });

    constructor() {
        // the app's rule, on every command whoever runs it: the returned function removes it
        effect((onCleanup) => {
            const model = this.chart.current?.model;
            if (model) onCleanup(model.use(keepOneVisible));
        });
    }

    protected ask(request: (typeof REQUESTS)[number]) {
        const model = this.chart.current?.model;
        if (!model) return;
        const exchange = answer(model, this.data, request);
        this.exchanges.update((before) => [
            { ...exchange, id: (before[0]?.id ?? 0) + 1 },
            ...before,
        ]);
    }
}
