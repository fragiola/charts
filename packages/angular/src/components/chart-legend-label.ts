import { Component, type Signal } from "@angular/core";
import type { ChartTypes } from "@fragiola/charts";
import type { ChartLegendItemState } from "../inject/inject-chart-legend-item.ts";
import { injectLegendItem } from "../inject/legend-tokens.ts";
import { bindAttributes } from "../utils/bind-attributes.ts";
import { injectHost } from "../utils/host.ts";

/**
 * `[chartLegendLabel]`: the series' name (the app's `span`, `data-charts-part="legend-label"`),
 * inside `[chartLegendItem]`. With no content of the app's it writes the series' id, the app's own
 * string: write the name as its content when the id is not it.
 */
@Component({
    selector: "[chartLegendLabel]",
    exportAs: "chartLegendLabel",
    template: `<ng-content>{{ state().seriesId }}</ng-content>`,
})
export class ChartLegendLabel<T extends ChartTypes = ChartTypes> {
    /** the item's state */
    readonly state: Signal<ChartLegendItemState<T>>;

    constructor() {
        const element = injectHost<HTMLElement>();
        this.state = injectLegendItem("chartLegendLabel") as unknown as Signal<
            ChartLegendItemState<T>
        >;
        bindAttributes(element, () => ({ "data-charts-part": "legend-label" }));
    }
}
