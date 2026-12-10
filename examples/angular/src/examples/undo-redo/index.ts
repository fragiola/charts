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
import { createUndo, type Undo, type UndoSnapshot } from "../_kit/undo";
import { styles } from "./styles";

// Undo and redo, as app code. The viewport, the brush and the selection are model state, and
// every change to them is a commit the model tells its listeners about: `_kit/undo.ts` keeps the
// state before each one and goes back with the library's `restoreCommands`. What counts as a
// step is this app's policy (a whole gesture is one step; a hover or a hidden series is none),
// which is why undo is a file you copy and not a feature of the package. Zoom, pan, brush
// (Shift + drag) and click points, then undo with the buttons, or with Ctrl+Z and Ctrl+Shift+Z
// while the chart has the focus.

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

const NO_HISTORY: UndoSnapshot = { canUndo: false, canRedo: false, steps: 0 };

@Component({
    selector: "app-undo-redo",
    imports: [CHART, Button],
    template: `
        <div [class]="styles.layout">
            <div [class]="styles.bar">
                <button
                    kitButton
                    variant="outline"
                    size="sm"
                    [disabled]="!history().canUndo"
                    (click)="undo()?.undo()"
                >Undo</button>
                <button
                    kitButton
                    variant="outline"
                    size="sm"
                    [disabled]="!history().canRedo"
                    (click)="undo()?.redo()"
                >Redo</button>
                <output data-testid="steps" [class]="styles.steps">{{ history().steps }} {{ history().steps === 1 ? "step" : "steps" }} to undo</output>
            </div>
            <div
                chartRoot
                [document]="document"
                [data]="data"
                [insets]="insets"
                [chartRef]="chart"
                (keydown)="onKeyDown($event)"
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
                        <span aria-hidden="true" [class]="styles.swatch(series.id)"></span>
                        {{ names[series.id] }}
                    </button>
                </div>
            </div>
        </div>
    `,
})
export default class UndoRedo {
    protected readonly styles = styles;
    /** The line's classes: its series' colour, read from its state, and its stroke. */
    protected lineClass(state: ChartSeriesState): string {
        return `${styles.series(state)} ${styles.line}`;
    }
    protected readonly format = format;
    protected readonly names = NAMES;
    protected readonly document = DOCUMENT;
    protected readonly insets = INSETS;
    protected readonly data = demo.temperatures();
    // the chart's model, for what lives outside its root: the toolbar and the history
    protected readonly chart = injectChartRef();
    protected readonly undo = signal<Undo | null>(null);
    protected readonly history = signal<UndoSnapshot>(NO_HISTORY);
    private readonly model = computed(() => this.chart.current?.model);

    constructor() {
        // one history per model: made when the chart has one, destroyed with it
        effect((onCleanup) => {
            const model = this.model();
            if (!model) return;
            const created = createUndo(model);
            this.undo.set(created);
            this.history.set(created.getSnapshot());
            const stop = created.subscribe(() =>
                this.history.set(created.getSnapshot()),
            );
            onCleanup(() => {
                stop();
                created.destroy();
                this.undo.set(null);
                this.history.set(NO_HISTORY);
            });
        });
    }

    /** Ctrl or Command + Z undoes, with Shift it redoes: on the chart, where the focus is. */
    protected onKeyDown(event: KeyboardEvent) {
        if (!(event.ctrlKey || event.metaKey)) return;
        if (event.key.toLowerCase() !== "z") return;
        event.preventDefault();
        if (event.shiftKey) this.undo()?.redo();
        else this.undo()?.undo();
    }
}
