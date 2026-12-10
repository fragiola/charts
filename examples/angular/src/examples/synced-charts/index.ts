import { Component, effect } from "@angular/core";
import {
    CHART,
    type ChartData,
    type ChartDocument,
    injectChartRef,
} from "@fragiola/charts-angular";
import { demo } from "../_kit/data";
import { format } from "../_kit/format";
import { styles } from "./styles";
import { syncHover, syncViewports } from "./sync";

// Three charts over the same days, sharing the zoom and the crosshair by value. They have
// different widths and margins, so no pixel is shared: only the day. The zoom is copied through
// the models (each commit is re-run on the others) and the crosshair through the engines (the
// day under one chart's pointer is hovered on the others). Both are `subscribe` and `run` in
// `sync.ts`: the library has no group object, and which charts follow which is the app's.

interface Panel {
    readonly id: string;
    readonly name: string;
    readonly unit: string;
    readonly label: string;
    /** each chart its own layout: the sync is by value, never by pixel */
    readonly insets: {
        top: number;
        bottom: number;
        start: number;
        end: number;
    };
}

const PANELS: readonly Panel[] = [
    {
        id: "solar",
        name: "Solar",
        unit: "MWh",
        label: "Daily output of the solar farm in 2025",
        insets: { top: 28, bottom: 28, start: 48, end: 16 },
    },
    {
        id: "wind",
        name: "Wind",
        unit: "MWh",
        label: "Daily output of the wind farm in 2025",
        insets: { top: 28, bottom: 28, start: 96, end: 48 },
    },
    {
        id: "lisbon",
        name: "Lisbon",
        unit: "°C",
        label: "Daily mean temperature in Lisbon in 2025",
        insets: { top: 28, bottom: 28, start: 48, end: 16 },
    },
];

const documentOf = (seriesId: string): ChartDocument => ({
    version: 1,
    axes: [
        { id: "day", dimension: "x", scale: "time", timeZone: "UTC" },
        { id: "value", dimension: "y", scale: "linear", nice: true },
    ],
    series: [{ id: seriesId, kind: "line", xAxisId: "day", yAxisId: "value" }],
});
const DOCUMENTS = PANELS.map((panel) => documentOf(panel.id));

const UNITS = Object.fromEntries(PANELS.map((panel) => [panel.id, panel.unit]));

/** One store for the three series: the farms' output and a city's temperature. */
function loadData(): ChartData {
    const data = demo.energy();
    const lisbon = demo.temperatures().get("lisbon");
    if (lisbon) data.set("lisbon", { x: lisbon.x, y: lisbon.y });
    return data;
}

@Component({
    selector: "app-synced-charts",
    imports: [CHART],
    template: `
        <div [class]="styles.layout">
            @for (panel of panels; track panel.id; let index = $index) {
                <div
                    chartRoot
                    [chartRef]="refs[index]"
                    [document]="documents[index]"
                    [data]="data"
                    [insets]="panel.insets"
                    [attr.data-testid]="'chart-' + panel.id"
                    [class]="styles.root(index)"
                >
                    <svg
                        chartPlot
                        [attr.aria-label]="panel.label"
                        aria-roledescription="line chart"
                        [class]="styles.plot"
                    >
                        <svg:g chartGridlines axisId="value" [lineClass]="styles.gridline" />
                        <svg:g chartSeries [itemClass]="styles.series(index)">
                            <svg:path *chartSeriesTemplate chartLine [class]="styles.line" />
                        </svg:g>
                        <svg:g chartAxis axisId="day">
                            <svg:g *chartAxisTicks="let tick; let axis = axis" [chartAxisTick]="tick">
                                <svg:line y2="5" [class]="styles.tickMark" />
                                <svg:text y="20" text-anchor="middle" [class]="styles.tickLabel">{{ format.tick(tick.value, axis.interval) }}</svg:text>
                            </svg:g>
                        </svg:g>
                        <svg:g chartAxis axisId="value">
                            <svg:g *chartAxisTicks="let tick" [chartAxisTick]="tick">
                                <svg:text x="-8" dy="0.32em" text-anchor="end" [class]="styles.tickLabel">{{ format.number(tick.value) }}</svg:text>
                            </svg:g>
                        </svg:g>
                        <svg:g chartCrosshair>
                            <svg:line chartCrosshairLine [class]="styles.crosshairLine" />
                            <svg:circle chartCrosshairMarker [class]="styles.crosshairMarker(index)" />
                        </svg:g>
                        <svg:rect chartFocusIndicator [class]="styles.focusIndicator" />
                        <svg:circle chartFocusIndicator r="6" [class]="styles.focusIndicator" />
                    </svg>
                    <span [class]="styles.name">{{ panel.name }}, {{ panel.unit }}</span>
                    <div
                        chartTooltip
                        #tooltip="chartTooltip"
                        [attr.data-testid]="'tooltip-' + panel.id"
                        offset="12"
                        [class]="styles.tooltip"
                    >
                        @if (tooltip.state(); as shown) {
                            <span [class]="styles.tooltipDay">{{ format.day(shown.target.x) }}</span>
                            <span [class]="styles.tooltipValue">{{ format.number(shown.target.y) }} {{ units[shown.target.seriesId] }}</span>
                        }
                    </div>
                </div>
            }
        </div>
    `,
})
export default class SyncedCharts {
    protected readonly styles = styles;
    protected readonly format = format;
    protected readonly panels = PANELS;
    protected readonly documents = DOCUMENTS;
    protected readonly units = UNITS;
    protected readonly data = loadData();
    // a handle per chart: its model and engine, once it is rendered
    protected readonly refs = [
        injectChartRef(),
        injectChartRef(),
        injectChartRef(),
    ];

    constructor() {
        effect((onCleanup) => {
            const [a, b, c] = this.refs.map((chart) => chart.current);
            if (!a || !b || !c) return;
            const stopViewports = syncViewports(
                [a.model, b.model, c.model],
                "day",
            );
            const stopHover = syncHover([a.engine, b.engine, c.engine], "day");
            onCleanup(() => {
                stopViewports();
                stopHover();
            });
        });
    }
}
