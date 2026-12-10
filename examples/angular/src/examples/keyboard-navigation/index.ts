import { Component, signal } from "@angular/core";
import {
    type AnnounceFormatter,
    CHART,
    type ChartAnnouncement,
    type ChartDocument,
    type KeymapEntry,
} from "@fragiola/charts-angular";
import { announce } from "../_kit/announce";
import { demo } from "../_kit/data";
import { format } from "../_kit/format";
import { FocusPath } from "./focus-path";
import { KeysHelp } from "./keys-help";
import { MonthBars } from "./month-bars";
import { styles } from "./styles";

// Structured navigation, made visible. The plot is one tab stop and the focus is model state
// with three levels: the chart, a series, a bar. The arrows walk a level, Enter goes in, Escape
// comes out, Up and Down change series at the same month. Under the chart, three things a
// sighted person normally never sees: where the focus is (read from the model), what a screen
// reader was just told (each record turned into this app's sentence), and the keys, listed from
// the engine's own keymap. The keymap is data: this example adds J and K to it, and the help
// shows them without being told. The buttons move the focus with the same commands the keys run.

const NAMES: Record<string, string> = {
    core: "Core",
    cloud: "Cloud",
    support: "Support",
};
const nameOf = (seriesId: string) => NAMES[seriesId] ?? seriesId;

function documentOf(months: readonly string[]): ChartDocument {
    return {
        version: 1,
        axes: [
            { id: "month", dimension: "x", scale: "band", categories: months },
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

/** Past the last bar comes the first again, and Enter goes back to the bar Escape left. */
const NAVIGATION = { wrap: true, remember: true };

/** The default keys, plus J and K for next and previous: a stable function. */
const withLetters = (defaults: readonly KeymapEntry[]): KeymapEntry[] => [
    ...defaults,
    { key: "j", action: "next", command: { command: "focus.next" } },
    { key: "k", action: "previous", command: { command: "focus.previous" } },
];

/** The records are the library's, the sentences are the app's. */
const sentenceOf = announce.formatter({
    seriesName: nameOf,
    x: format.month,
    y: (value) => `${format.number(value)} thousand dollars`,
});

@Component({
    selector: "app-keyboard-navigation",
    imports: [CHART, FocusPath, KeysHelp, MonthBars],
    template: `
        <div
            chartRoot
            [document]="document"
            [data]="revenue.data"
            [insets]="insets"
            [navigation]="navigation"
            [keymap]="withLetters"
            [announce]="say"
            [class]="styles.root"
        >
            <div data-testid="chart" [class]="styles.frame">
                <svg
                    chartPlot
                    aria-label="Revenue by month for the Core, Cloud and Support lines in 2025"
                    aria-roledescription="bar chart"
                    [class]="styles.plot"
                >
                    <svg:g chartGridlines axisId="revenue" [lineClass]="styles.gridline" />
                    <svg:g chartSeries>
                        <svg:g *chartSeriesTemplate appMonthBars></svg:g>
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
                    <!-- one part, two elements: the series level's box and the point level's circle -->
                    <svg:rect
                        chartFocusIndicator
                        data-testid="focus-indicator"
                        [class]="styles.focusIndicator"
                    />
                    <svg:circle
                        chartFocusIndicator
                        r="6"
                        data-testid="focus-indicator"
                        [class]="styles.focusIndicator"
                    />
                </svg>
                <div chartLegend role="group" aria-label="Product lines" [class]="styles.legend">
                    <button
                        *chartLegendTemplate="let series"
                        [chartLegendItem]="series.id"
                        [class]="styles.legendItem"
                    >
                        <span aria-hidden="true" [class]="styles.swatch(series.id)"></span>{{ nameOf(series.id) }}
                    </button>
                </div>
            </div>
            <!-- inside the root, where the injection functions find the model and the engine -->
            <app-focus-path [nameOf]="nameOf" />
            <section aria-label="Announcements" [class]="styles.panel">
                <p [class]="styles.panelTitle">What a screen reader hears</p>
                <ol data-testid="heard" [class]="styles.heard">
                    @for (sentence of heard(); track $index) {
                        <li [class]="styles.heardItem">{{ sentence }}</li>
                    } @empty {
                        <li [class]="styles.heardEmpty">Nothing yet: Tab to the chart and press an arrow.</li>
                    }
                </ol>
            </section>
            <app-keys-help />
        </div>
    `,
})
export default class KeyboardNavigation {
    protected readonly styles = styles;
    protected readonly format = format;
    protected readonly nameOf = nameOf;
    protected readonly insets = INSETS;
    protected readonly navigation = NAVIGATION;
    protected readonly withLetters = withLetters;
    protected readonly revenue = demo.revenue();
    protected readonly document = documentOf(this.revenue.months);
    /** the last sentences, newest first: what the live region was given */
    protected readonly heard = signal<readonly string[]>([]);
    // the root's live region calls this for each record, and says what it returns
    protected readonly say: AnnounceFormatter = (record: ChartAnnouncement) => {
        const sentence = sentenceOf(record);
        if (sentence) {
            this.heard.update((before) => [sentence, ...before].slice(0, 4));
        }
        return sentence;
    };
}
