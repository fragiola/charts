import {
    Component,
    computed,
    contentChild,
    Directive,
    inject,
    type Signal,
    TemplateRef,
} from "@angular/core";
import {
    type ChartPointDatum,
    type ChartTypes,
    selectedPoints,
} from "@fragiola/charts";
import { ChartPoint } from "../directives/chart-point.ts";
import type { ChartPointsContext } from "../directives/chart-points.ts";
import { chartView } from "../inject/inject-chart-view.ts";
import {
    CHART_PLOT_CLIP,
    injectChartInternal,
    modelValue,
} from "../inject/internal.ts";
import { bindAttributes } from "../utils/bind-attributes.ts";
import { ChartOutlet } from "../utils/chart-outlet.ts";
import { injectHost } from "../utils/host.ts";

/** The selected points' layer state. */
export interface ChartSelectedPointsState {
    readonly count: number;
}

/**
 * `[chartSelectedPointsTemplate]`: the app's template for each selected point, inside
 * `[chartSelectedPoints]` (`<svg:circle *chartSelectedPointsTemplate="let point" [chartPoint]="point" />`).
 */
@Directive({ selector: "[chartSelectedPointsTemplate]" })
export class ChartSelectedPointsTemplate<T extends ChartTypes = ChartTypes> {
    /** @internal */
    readonly template = inject<TemplateRef<ChartPointsContext<T>>>(TemplateRef);

    static ngTemplateContextGuard<T extends ChartTypes>(
        _template: ChartSelectedPointsTemplate<T>,
        _context: unknown,
    ): _context is ChartPointsContext<T> {
        return true;
    }
}

/**
 * `[chartSelectedPoints]`: a `g` (the app's, clipped to the plot) with a mark per selected point,
 * wherever the series is drawn: the way a canvas chart shows its selection in the DOM layer. A
 * point of a hidden series, or past its data's end, is left out. Without a
 * `[chartSelectedPointsTemplate]`, each is a bare `[chartPoint]` circle.
 */
@Component({
    selector: "[chartSelectedPoints]",
    exportAs: "chartSelectedPoints",
    imports: [ChartOutlet, ChartPoint],
    template: `@for (point of points(); track key(point)) {@if (item(); as given) {<ng-container [chartOutlet]="given.template" [chartOutletContext]="{ $implicit: point, point: point }" />} @else {<svg:circle [chartPoint]="point" />}}`,
})
export class ChartSelectedPoints {
    /** the layer's state */
    readonly state: Signal<ChartSelectedPointsState>;
    /** @internal */
    protected readonly key = (point: ChartPointDatum) =>
        `${point.seriesId}\u0000${point.index}`;
    /** @internal */
    protected readonly item = contentChild(ChartSelectedPointsTemplate);
    /** @internal */
    protected readonly points: Signal<readonly ChartPointDatum[]>;

    constructor() {
        const element = injectHost<SVGGElement>();
        const internal = injectChartInternal();
        const clip = inject(CHART_PLOT_CLIP, { optional: true });
        const selection = modelValue(internal, (state) => state.selection);
        const view = chartView(internal);
        this.points = computed(() =>
            selectedPoints(selection(), view(), internal.current().data),
        );
        this.state = computed(() => ({ count: this.points().length }));
        bindAttributes(element, () => ({
            "data-charts-part": "selected-points",
            "clip-path": clip ? `url(#${clip})` : undefined,
        }));
    }
}
