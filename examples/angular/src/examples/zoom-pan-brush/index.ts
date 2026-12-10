import { Component, signal } from "@angular/core";
import {
    CHART,
    type ChartBrushHandleState,
    type ChartBrushState,
    type ChartDocument,
    type ChartSeriesState,
} from "@fragiola/charts-angular";
import { SEGMENTED_CONTROL } from "#/components/ui/segmented-control";
import { CITY_IDS, demo } from "../_kit/data";
import { format } from "../_kit/format";
import { styles } from "./styles";
import { Toolbar } from "./toolbar";

// Zoom, pan and brush. The plot turns the wheel, a drag and a pinch into viewport commands; the
// brush only marks a period, and what happens there is the app's: here a button zooms to it
// (`viewport.fit` with `to: "brush"`). The brush's two ends are `[chartBrushHandle]`s: draggable,
// and a slider each for the keyboard, named and worded by the app. The brushed period itself
// drags to move it, and is a slider too (`focusable`). A plain drag pans and Shift + drag
// brushes; the switch swaps the two (`dragAction`).

type DragAction = "pan" | "brush";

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

const INSETS = { top: 16, bottom: 32, start: 48, end: 16 };

/** What a screen reader says for a handle's value: the day, not its milliseconds. */
const handleDay = (state: ChartBrushHandleState) => format.day(state.value);

/** And for the brushed period as a whole: its first and last days. */
const periodDays = (state: ChartBrushState) => {
    const range = state.view.ranges[0]?.range;
    return range ? `${format.day(range[0])} to ${format.day(range[1])}` : "";
};

@Component({
    selector: "app-zoom-pan-brush",
    imports: [CHART, SEGMENTED_CONTROL, Toolbar],
    template: `
        <!-- dragAction: what a plain drag does; Shift + drag does the other -->
        <div
            chartRoot
            [document]="document"
            [data]="data"
            [insets]="insets"
            [dragAction]="dragAction()"
            data-testid="chart"
            [class]="styles.root"
        >
            <div [class]="styles.bar">
                <div kitSegmentedControl aria-label="A drag" [value]="dragAction()" (valueChange)="setDragAction($event)">
                    <button kitSegmentedControlItem value="pan">Drag pans</button>
                    <button kitSegmentedControlItem value="brush">Drag brushes</button>
                </div>
                <!-- inside the root, where injectChart finds the model -->
                <app-toolbar />
            </div>
            <div [class]="styles.frame">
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
                    <svg:rect
                        chartBrush
                        focusable
                        aria-label="Brushed period"
                        [valueText]="periodDays"
                        [class]="styles.brush"
                    />
                    <svg:rect
                        chartBrushHandle
                        edge="start"
                        aria-label="Brushed period, first day"
                        [valueText]="handleDay"
                        [class]="styles.brushHandle"
                    />
                    <svg:rect
                        chartBrushHandle
                        edge="end"
                        aria-label="Brushed period, last day"
                        [valueText]="handleDay"
                        [class]="styles.brushHandle"
                    />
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
            </div>
        </div>
    `,
})
export default class ZoomPanBrush {
    protected readonly styles = styles;
    /** The line's classes: its series' colour, read from its state, and its stroke. */
    protected lineClass(state: ChartSeriesState): string {
        return `${styles.series(state)} ${styles.line}`;
    }
    protected readonly format = format;
    protected readonly names = NAMES;
    protected readonly document = DOCUMENT;
    protected readonly insets = INSETS;
    protected readonly handleDay = handleDay;
    protected readonly periodDays = periodDays;
    protected readonly data = demo.temperatures();
    protected readonly dragAction = signal<DragAction>("pan");

    protected setDragAction(value: string | null) {
        if (value) this.dragAction.set(value as DragAction);
    }
}
