// Type fixtures (checked by `ngc` with strict templates, never run): the root takes its types from
// the document or the model, so its outputs, the two-way bindings and the chart ref are typed by
// the registry; the template contexts are typed by their guards; the injection functions are typed
// by the registry. `@ts-expect-error` marks what must not compile.
import { Component, Directive, signal } from "@angular/core";
import {
    CHART,
    type ChartDocument,
    type ChartState,
    type ChartTypes,
    type CommandEvent,
    createChartData,
    createChartModel,
    injectChartLegendItem,
    injectChartRef,
    injectChartSelector,
    injectChartSeries,
    type PointRef,
} from "../../src/index.ts";

interface Types extends ChartTypes {
    seriesId: "revenue" | "cost";
    axisId: "time" | "amount";
}

const DOCUMENT: ChartDocument<Types> = {
    version: 1,
    axes: [
        { id: "time", dimension: "x", scale: "time" },
        { id: "amount", dimension: "y", scale: "linear" },
    ],
    series: [
        { id: "revenue", kind: "line", xAxisId: "time", yAxisId: "amount" },
    ],
};

@Directive({ selector: "[appToggle]" })
export class AppToggle {
    readonly item = injectChartLegendItem<Types>("revenue");
    readonly series = injectChartSeries<Types>();
    readonly id: "revenue" | "cost" = this.item.state().seriesId;
}

@Component({
    selector: "app-typed",
    imports: [CHART, AppToggle],
    template: `
        <div chartRoot [model]="model" [data]="data" [chartRef]="chart" zoomAxisId="time"
            [brushAxisIds]="['time', 'amount']" [(hiddenSeries)]="hidden" [(selection)]="selection"
            (selectionChangeDetails)="onSelection($event.value, $event.event)"
            (issues)="count($event.length)">
            <svg chartPlot aria-label="Revenue">
                <svg:g chartGridlines axisId="amount" />
                <svg:g chartSeries>
                    <ng-template chartSeriesTemplate let-series>
                        <svg:path chartLine [series]="series" />
                        <svg:circle *chartPoints="let point; series: series" [chartPoint]="point" />
                    </ng-template>
                </svg:g>
                <svg:g chartAxis axisId="time">
                    <svg:g *chartAxisTicks="let tick; let lines = lines" [chartAxisTick]="tick">
                        <svg:text chartAxisTickLabel [lines]="lines ?? [tick.value.toFixed()]" />
                    </svg:g>
                </svg:g>
                <svg:g chartCrosshair #crosshair="chartCrosshair">
                    <svg:line chartCrosshairLine axisId="time" />
                </svg:g>
            </svg>
            <ul chartLegend>
                <li *chartLegendTemplate="let series"><button [chartLegendItem]="series.id">{{ series.id }}</button></li>
            </ul>
            <button appToggle></button>
        </div>
    `,
})
export class Typed {
    readonly model = createChartModel<Types>(DOCUMENT);
    readonly data = createChartData<Types>();
    readonly chart = injectChartRef<Types>();
    readonly zoomed = injectChartSelector(
        (state: ChartState<Types>) => Object.keys(state.viewport).length > 0,
        { chart: this.chart },
    );
    readonly flag: boolean | undefined = this.zoomed();
    readonly hidden = signal<readonly ("revenue" | "cost")[]>([]);
    readonly selection = signal<readonly PointRef<Types>[]>([]);

    onSelection(next: readonly PointRef<Types>[], event: CommandEvent<Types>) {
        const id: "revenue" | "cost" | undefined = next[0]?.seriesId;
        void id;
        void event.command;
    }

    count(length: number) {
        void length;
    }

    wrong() {
        // @ts-expect-error a chart ref's chart is `current`, not `value`
        void this.chart.value;
        const point = this.chart.current?.model.get("selection")[0];
        // @ts-expect-error not a series of the registry
        const other: "profit" | undefined = point?.seriesId;
        void other;
    }
}
