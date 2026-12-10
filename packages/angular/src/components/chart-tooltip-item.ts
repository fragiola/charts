import {
    Component,
    computed,
    forwardRef,
    inject,
    input,
    type Signal,
} from "@angular/core";
import {
    type ChartTypes,
    type HoverTarget,
    pointValues,
} from "@fragiola/charts";
import { injectChartInternal, seriesOf } from "../inject/internal.ts";
import {
    CHART_TOOLTIP_ITEM,
    type ChartTooltipItemState,
    injectTooltip,
} from "../inject/tooltip-tokens.ts";
import { bindAttributes, dataAttributes } from "../utils/bind-attributes.ts";
import { injectHost } from "../utils/host.ts";
import type { ChartTooltipState } from "./chart-tooltip.ts";

/**
 * `[chartTooltipItem]="point"`: one point of a `[chartTooltip]` (the app's `div`,
 * `data-charts-part="tooltip-item"`, `data-series-id`, `data-series-index`, `data-kind`, and
 * `data-target` on the point the tooltip is anchored on). Its marker, label and values are parts
 * that read its point (`[chartTooltipMarker]`, `[chartTooltipLabel]`, `[chartTooltipValue]`). With
 * no content of the app's: a marker, the series' id, and its values when the root has a `format`
 * (the value, then one per field its series shows, with `data-field`).
 */
@Component({
    selector: "[chartTooltipItem]",
    exportAs: "chartTooltipItem",
    providers: [
        {
            provide: CHART_TOOLTIP_ITEM,
            useFactory: () => inject(forwardRef(() => ChartTooltipItem)).state,
        },
    ],
    template: `<ng-content><span data-charts-part="tooltip-marker" aria-hidden="true"></span><span data-charts-part="tooltip-label">{{ state().point.seriesId }}</span>@if (text(); as write) {<span data-charts-part="tooltip-value">{{ write(state().values.valueAxisId, state().values.value) }}</span>}@for (field of fields(); track field.field) {<span data-charts-part="tooltip-value" [attr.data-field]="field.field">{{ text()?.(field.axisId, field.value) }}</span>}</ng-content>`,
})
export class ChartTooltipItem<T extends ChartTypes = ChartTypes> {
    /** the point it is for: one of the tooltip's `state()?.points` */
    readonly point = input.required<HoverTarget<T>>({
        alias: "chartTooltipItem",
    });
    /** the item's state */
    readonly state: Signal<ChartTooltipItemState<T>>;
    /** @internal */
    protected readonly text;
    /** @internal the fields the default content writes: none without a format */
    protected readonly fields;

    constructor() {
        const element = injectHost<HTMLElement>();
        const tooltip = injectTooltip("chartTooltipItem");
        this.text = tooltip.text;
        const series = seriesOf(
            injectChartInternal(),
            () => this.point().seriesId as string,
        );
        // the tooltip's last state: an item outlives it for the moment the app's template
        // takes the item away
        let last: ChartTooltipState | null = null;
        this.state = computed((): ChartTooltipItemState => {
            const point = this.point() as HoverTarget;
            const view = series();
            last = tooltip.state() ?? last;
            return {
                point,
                seriesIndex: view?.index,
                kind: view?.kind,
                target: point.seriesId === last?.target.seriesId,
                values: pointValues(point, view),
                tooltip: last as ChartTooltipState,
            };
        }) as unknown as Signal<ChartTooltipItemState<T>>;
        this.fields = computed(() =>
            this.text() ? this.state().values.fields : [],
        );
        bindAttributes(element, () => {
            const state = this.state() as ChartTooltipItemState;
            return dataAttributes({
                "charts-part": "tooltip-item",
                "series-id": state.point.seriesId,
                "series-index": state.seriesIndex,
                kind: state.kind,
                target: state.target,
            });
        });
    }
}
