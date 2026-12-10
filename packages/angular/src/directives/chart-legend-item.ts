import {
    Directive,
    forwardRef,
    inject,
    input,
    type Signal,
} from "@angular/core";
import type { ChartTypes } from "@fragiola/charts";
import {
    type ChartLegendItemState,
    chartLegendItem,
} from "../inject/inject-chart-legend-item.ts";
import { injectChartInternal } from "../inject/internal.ts";
import { CHART_LEGEND_ITEM } from "../inject/legend-tokens.ts";
import {
    bindAttributes,
    bindBaseAttributes,
} from "../utils/bind-attributes.ts";
import { injectHost } from "../utils/host.ts";

/**
 * `[chartLegendItem]="seriesId"`: a toggle `button` (the app's) for a series (`aria-pressed` while
 * shown, `data-hidden` while hidden, `data-focused` while the keyboard's focus in the plot is on
 * its series): a click runs `series.toggle`, before the app's own `(click)`. Its label is the
 * app's content: `[chartLegendMarker]` and `[chartLegendLabel]` read its series, or the app's own
 * elements.
 */
@Directive({
    selector: "[chartLegendItem]",
    exportAs: "chartLegendItem",
    host: { "(click)": "toggle()" },
    providers: [
        {
            provide: CHART_LEGEND_ITEM,
            useFactory: () => inject(forwardRef(() => ChartLegendItem)).state,
        },
    ],
})
export class ChartLegendItem<T extends ChartTypes = ChartTypes> {
    /** the series (`[chartLegendItem]="'revenue'"`) */
    readonly seriesId = input.required<T["seriesId"]>({
        alias: "chartLegendItem",
    });
    /** the item's state */
    readonly state: Signal<ChartLegendItemState<T>>;
    /** shows or hides the series (what a click does) */
    readonly toggle: () => void;

    constructor() {
        const element = injectHost<HTMLElement>();
        const part = chartLegendItem(
            injectChartInternal(),
            () => this.seriesId() as string,
        );
        this.state = part.state as unknown as Signal<ChartLegendItemState<T>>;
        this.toggle = part.toggle;
        bindAttributes(element, part.props);
        bindBaseAttributes(element, () => ({ type: "button" }));
    }
}
