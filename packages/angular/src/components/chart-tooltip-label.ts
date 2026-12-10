import { Component, type Signal } from "@angular/core";
import type { ChartTypes } from "@fragiola/charts";
import {
    type ChartTooltipItemState,
    injectTooltipItem,
} from "../inject/tooltip-tokens.ts";
import { bindAttributes } from "../utils/bind-attributes.ts";
import { injectHost } from "../utils/host.ts";

/**
 * `[chartTooltipLabel]`: the series' name (the app's `span`, `data-charts-part="tooltip-label"`),
 * inside `[chartTooltipItem]`. With no content of the app's it writes the series' id, the app's
 * own string: write the name as its content when the id is not it.
 */
@Component({
    selector: "[chartTooltipLabel]",
    exportAs: "chartTooltipLabel",
    template: `<ng-content>{{ state().point.seriesId }}</ng-content>`,
})
export class ChartTooltipLabel<T extends ChartTypes = ChartTypes> {
    /** the item's state */
    readonly state: Signal<ChartTooltipItemState<T>>;

    constructor() {
        const element = injectHost<HTMLElement>();
        this.state = injectTooltipItem(
            "chartTooltipLabel",
        ) as unknown as Signal<ChartTooltipItemState<T>>;
        bindAttributes(element, () => ({
            "data-charts-part": "tooltip-label",
        }));
    }
}
