import {
    Component,
    type ElementRef,
    effect,
    signal,
    untracked,
    viewChild,
} from "@angular/core";
import { CHART, type ChartDocument } from "@fragiola/charts-angular";
import { Button } from "#/components/atoms/clickable";
import { announce } from "../_kit/announce";
import { demo } from "../_kit/data";
import { format } from "../_kit/format";
import { FollowControls } from "./follow-controls";
import { styles } from "./styles";

// A live feed on the append path. The store keeps its last 50 000 points (`maxLength`) and the
// app only appends: 20 more every 200 ms, the oldest 20 dropped with them. The chart follows
// by itself: an axis that is not zoomed shows the whole window, a zoomed axis whose view ends at
// the newest point keeps its span and moves with the feed, and one that was scrolled back stays
// where it is until "Go live". The hover, the selection and the keyboard's focus move with
// their points, and a screen reader hears the new data as a sentence of the app's, at most once
// every few seconds.

const WINDOW = 50_000;
const PER_TICK = 20;
const TICK_MS = 200;

const DOCUMENT: ChartDocument = {
    version: 1,
    axes: [
        { id: "time", dimension: "x", scale: "time", timeZone: "UTC" },
        { id: "value", dimension: "y", scale: "linear", nice: true },
    ],
    series: [{ id: "feed", kind: "line", xAxisId: "time", yAxisId: "value" }],
};

const INSETS = { top: 16, bottom: 32, start: 48, end: 16 };

/** The app's sentences: a stream's new points are said like any other change. */
const formatAnnouncement = announce.formatter({
    seriesName: () => "Sensor",
    x: format.instant,
    y: format.number,
});

@Component({
    selector: "app-streaming",
    imports: [CHART, Button, FollowControls],
    template: `
        <div
            chartRoot
            [document]="document"
            [data]="feed.data"
            [insets]="insets"
            data-testid="chart"
            [class]="styles.root"
        >
            <div [class]="styles.bar">
                <button
                    kitButton
                    variant="outline"
                    size="sm"
                    [attr.aria-pressed]="!running()"
                    (click)="running.set(!running())"
                >{{ running() ? "Pause" : "Resume" }}</button>
                <!-- inside the root, where injectChart finds the model -->
                <app-follow-controls />
                <output
                    #status
                    data-testid="feed-status"
                    data-appended="0"
                    [class]="styles.status"
                >0 points appended</output>
            </div>
            <div [class]="styles.frame">
                <svg
                    chartPlot
                    aria-label="A sensor's readings, one a minute, live"
                    aria-roledescription="line chart"
                    [class]="styles.plot"
                >
                    <svg:g chartGridlines axisId="value" [lineClass]="styles.gridline" />
                    <svg:g chartSeries [itemClass]="styles.series">
                        <svg:path *chartSeriesTemplate chartLine [class]="styles.line" />
                    </svg:g>
                    <svg:g chartAxis axisId="time">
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
                    <svg:g chartSelectedPoints>
                        <svg:circle
                            *chartSelectedPointsTemplate="let point"
                            [chartPoint]="point"
                            [class]="styles.selectedPoint"
                        />
                    </svg:g>
                    <svg:g chartCrosshair>
                        <svg:line chartCrosshairLine [class]="styles.crosshairLine" />
                        <svg:circle chartCrosshairMarker [class]="styles.crosshairMarker" />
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
                        <span [class]="styles.tooltipTime">{{ format.instant(shown.target.x) }}</span>
                        <span [class]="styles.tooltipValue">{{ format.number(shown.target.y) }}</span>
                    }
                </div>
                <div
                    chartLiveRegion
                    data-testid="live-region"
                    [class]="styles.live"
                    [format]="formatAnnouncement"
                ></div>
            </div>
        </div>
    `,
})
export default class Streaming {
    protected readonly styles = styles;
    protected readonly format = format;
    protected readonly document = DOCUMENT;
    protected readonly insets = INSETS;
    protected readonly formatAnnouncement = formatAnnouncement;
    protected readonly feed = demo.feed("feed", WINDOW);
    protected readonly running = signal(true);
    private readonly status =
        viewChild.required<ElementRef<HTMLOutputElement>>("status");

    constructor() {
        effect((onCleanup) => {
            if (!this.running()) return;
            let appended = Number(
                untracked(() => this.status().nativeElement.dataset.appended) ??
                    0,
            );
            const timer = setInterval(() => {
                // all the app does: the store grows, drops its oldest points and tells the chart
                const result = this.feed.data.append(
                    "feed",
                    this.feed.next(PER_TICK),
                );
                if (!result.ok) return;
                appended += PER_TICK;
                // written straight to the DOM: a counter is no reason to render the example
                const status = this.status().nativeElement;
                status.dataset.appended = String(appended);
                status.textContent = `${format.number(appended)} points appended`;
            }, TICK_MS);
            onCleanup(() => clearInterval(timer));
        });
    }
}
