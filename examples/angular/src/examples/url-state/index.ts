import { Component, computed, effect, signal, untracked } from "@angular/core";
import {
    CHART,
    type ChartDocument,
    type ChartSeriesState,
    type CommandError,
    injectChartRef,
    restoreCommands,
} from "@fragiola/charts-angular";
import { Button } from "#/components/atoms/clickable";
import { CITY_IDS, demo } from "../_kit/data";
import { format } from "../_kit/format";
import { urlState } from "../_kit/url-state";
import { styles } from "./styles";

// The chart's state in the URL, as app code. Zoom, hide a city or select a point and the
// address follows (its hash here, so the page's own query is left alone); open that address, or
// reload, and the chart is back where it was. Reading is the careful half: a URL is untrusted
// input, so `_kit/url-state.ts` parses it loosely, the library's `restoreCommands` turns it into
// commands, and `dispatch` validates them. A link that asks for something the chart cannot do
// is refused as a whole, with the reason as data, and the chart stays as it was.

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

/** The commits this example runs from a link: tagged, so a listener can tell them apart. */
const URL_META = { source: "url" } as const;

/** Two links someone might send: one the chart can follow, one it cannot. */
const SHARED_LINK = `view=day:${Date.UTC(2025, 5, 1)}~${Date.UTC(2025, 8, 1)}&hidden=porto&select=lisbon.200`;
const BROKEN_LINK = `view=day:${Date.UTC(2025, 5, 1)}~${Date.UTC(2025, 8, 1)}&select=madrid.12`;

@Component({
    selector: "app-url-state",
    imports: [CHART, Button],
    template: `
        <div [class]="styles.layout">
            <div [class]="styles.bar">
                <button kitButton variant="outline" size="sm" (click)="restore(sharedLink)">Open a shared link</button>
                <button kitButton variant="outline" size="sm" (click)="restore(brokenLink)">Open a broken link</button>
                <button kitButton variant="outline" size="sm" (click)="restore('')">Clear</button>
            </div>
            <output data-testid="link" [class]="styles.link">{{ shown() }}</output>
            @if (refusal(); as refused) {
                <p role="alert" data-testid="refusal" [class]="styles.refusal">The link was refused, and nothing changed: {{ refused.code }}{{ refused.path ? " at " + refused.path : "" }}. {{ refused.message }}</p>
            }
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
        </div>
    `,
})
export default class UrlState {
    protected readonly styles = styles;
    /** The line's classes: its series' colour, read from its state, and its stroke. */
    protected lineClass(state: ChartSeriesState): string {
        return `${styles.series(state)} ${styles.line}`;
    }
    protected readonly format = format;
    protected readonly names = NAMES;
    protected readonly document = DOCUMENT;
    protected readonly insets = INSETS;
    protected readonly sharedLink = SHARED_LINK;
    protected readonly brokenLink = BROKEN_LINK;
    protected readonly data = demo.temperatures();
    protected readonly chart = injectChartRef();
    protected readonly link = signal("");
    protected readonly refusal = signal<CommandError | null>(null);
    protected readonly shown = computed(() => {
        const link = this.link();
        return link
            ? `#${link}`
            : "Nothing to share yet: zoom, hide a city or select a point";
    });

    constructor() {
        effect((onCleanup) => {
            const model = this.chart.current?.model;
            if (!model) return;
            untracked(() => {
                const fromAddress = () =>
                    this.restore(window.location.hash.slice(1));
                fromAddress();
                window.addEventListener("hashchange", fromAddress);
                // each finished commit is written to the address: a gesture's steps are skipped
                const stop = model.subscribe((event) => {
                    if (event.transient) return;
                    const search = urlState.encode(event.after);
                    this.link.set(search);
                    // a change the person made answers the last refusal
                    if (event.meta.source !== URL_META.source) {
                        this.refusal.set(null);
                    }
                    // replaced, not pushed: the page's back button stays the page's
                    window.history.replaceState(
                        null,
                        "",
                        `${window.location.pathname}${window.location.search}${search ? `#${search}` : ""}`,
                    );
                });
                this.link.set(urlState.encode(model.get("chart-state")));
                onCleanup(() => {
                    window.removeEventListener("hashchange", fromAddress);
                    stop();
                });
            });
        });
    }

    /** Takes the chart to what a query string asks for, or says why it cannot. */
    protected restore(search: string) {
        const model = this.chart.current?.model;
        if (!model) return;
        const commands = restoreCommands(
            model.get("chart-state"),
            urlState.decode(search),
        );
        if (commands.length === 0) {
            this.refusal.set(null);
            return;
        }
        // one batch: all of the link applies, or none of it
        const result = model.dispatch(
            { command: "batch", payload: { commands } },
            { meta: URL_META },
        );
        this.refusal.set(result.ok ? null : result.error);
    }
}
