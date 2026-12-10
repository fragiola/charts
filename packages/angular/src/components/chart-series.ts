import {
    Component,
    computed,
    contentChild,
    Directive,
    inject,
    input,
    type Signal,
    TemplateRef,
} from "@angular/core";
import type { ChartTypes, SeriesKind, SeriesView } from "@fragiola/charts";
import { ChartArea } from "../directives/chart-area.ts";
import { ChartBar } from "../directives/chart-bar.ts";
import { ChartBars } from "../directives/chart-bars.ts";
import { ChartLine } from "../directives/chart-line.ts";
import { ChartPoint } from "../directives/chart-point.ts";
import { ChartPoints } from "../directives/chart-points.ts";
import { ChartRule } from "../directives/chart-rule.ts";
import { ChartRules } from "../directives/chart-rules.ts";
import { chartSeries } from "../inject/inject-chart-series.ts";
import {
    CHART_PLOT_CLIP,
    CHART_SERIES,
    engineValue,
    injectChartInternal,
} from "../inject/internal.ts";
import { bindAttributes } from "../utils/bind-attributes.ts";
import { ChartOutlet } from "../utils/chart-outlet.ts";
import { injectHost } from "../utils/host.ts";

/** The series layer's state. */
export interface ChartSeriesLayerState {
    readonly count: number;
}

/** What the app's template for a series is given: `let-series`. */
export interface ChartSeriesContext<T extends ChartTypes = ChartTypes> {
    readonly $implicit: SeriesView<T>;
    readonly series: SeriesView<T>;
}

/**
 * `[chartSeriesTemplate]`: the app's template for each visible series, inside `[chartSeries]`
 * (`<ng-template chartSeriesTemplate let-series>`, or `*chartSeriesTemplate="let series"` on one
 * element). It is rendered inside the series' `g`, so the parts in it draw that series.
 */
@Directive({ selector: "[chartSeriesTemplate]" })
export class ChartSeriesTemplate<T extends ChartTypes = ChartTypes> {
    /** @internal */
    readonly template = inject(TemplateRef<ChartSeriesContext<T>>);

    static ngTemplateContextGuard<T extends ChartTypes>(
        _template: ChartSeriesTemplate<T>,
        _context: unknown,
    ): _context is ChartSeriesContext<T> {
        return true;
    }
}

/** @internal One series' `g`: its `data-*`, and its series for the parts inside it. */
@Directive({
    selector: "[chartSeriesGroup]",
    providers: [
        {
            provide: CHART_SERIES,
            useFactory: () => inject(ChartSeriesGroup).series,
        },
    ],
})
export class ChartSeriesGroup {
    readonly chartSeriesGroup = input.required<SeriesView>();
    readonly series: Signal<SeriesView> = this.chartSeriesGroup;

    constructor() {
        const element = injectHost<SVGGElement>();
        const { props } = chartSeries(
            injectChartInternal(),
            () => this.chartSeriesGroup(),
            "chartSeries",
        );
        bindAttributes(element, () => ({
            ...props(),
            "data-charts-part": "series",
        }));
    }
}

/**
 * `[chartSeries]`: the series layer (the app's `g`, clipped to the plot), and a `g` per visible
 * series (`data-charts-part="series"`, `data-series-id`, `data-series-index`, `data-kind`,
 * `data-selected`) around the app's `[chartSeriesTemplate]` for it. Without one, each series is
 * drawn by the bare part of its kind: a `[chartLine]`, a `[chartArea]` under its `[chartLine]`,
 * `*chartBars`, `*chartPoints`, or a rule's `*chartRules` under its `*chartPoints`.
 */
@Component({
    selector: "[chartSeries]",
    exportAs: "chartSeries",
    imports: [
        ChartSeriesGroup,
        ChartOutlet,
        ChartLine,
        ChartArea,
        ChartBars,
        ChartBar,
        ChartPoints,
        ChartPoint,
        ChartRules,
        ChartRule,
    ],
    template: `@for (view of visible(); track view.seriesId) {<svg:g [chartSeriesGroup]="view" [attr.class]="itemClass()">@if (item(); as given) {<ng-container [chartOutlet]="given.template" [chartOutletContext]="{ $implicit: view, series: view }" />} @else {@switch (view.kind) {@case ("line") {<svg:path chartLine />} @case ("area") {<svg:path chartArea /><svg:path chartLine />} @case ("bar") {<svg:rect *chartBars="let bar" [chartBar]="bar" />} @case ("scatter") {<svg:circle *chartPoints="let point" [chartPoint]="point" />} @case ("rule") {<svg:path *chartRules="let rule" [chartRule]="rule" /><svg:circle *chartPoints="let point" [chartPoint]="point" />}}}</svg:g>}`,
})
export class ChartSeries {
    /** only the series of these kinds */
    readonly kind = input<SeriesKind | readonly SeriesKind[] | undefined>();
    /** the class of each series' `g` (its state is on its `data-*`) */
    readonly itemClass = input<string | undefined>();
    /** the layer's state */
    readonly state: Signal<ChartSeriesLayerState>;
    /** @internal */
    protected readonly item = contentChild(ChartSeriesTemplate);
    /** @internal */
    protected readonly visible: Signal<readonly SeriesView[]>;

    constructor() {
        const element = injectHost<SVGGElement>();
        const internal = injectChartInternal();
        const clip = inject(CHART_PLOT_CLIP, { optional: true });
        const all = engineValue(
            internal,
            ["view"],
            (engine) => engine.get("view").series,
        );
        this.visible = computed(() => {
            const kind = this.kind();
            if (kind === undefined) return all();
            const kinds: readonly SeriesKind[] =
                typeof kind === "string" ? [kind] : kind;
            return all().filter((view) => kinds.includes(view.kind));
        });
        this.state = computed(() => ({ count: this.visible().length }));
        bindAttributes(element, () => ({
            "data-charts-part": "series-layer",
            "clip-path": clip ? `url(#${clip})` : undefined,
        }));
    }
}
