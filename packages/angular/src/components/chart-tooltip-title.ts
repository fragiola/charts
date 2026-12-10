import { Component, type Signal } from "@angular/core";
import type { ChartTypes } from "@fragiola/charts";
import { injectTooltip } from "../inject/tooltip-tokens.ts";
import { bindAttributes } from "../utils/bind-attributes.ts";
import { injectHost } from "../utils/host.ts";
import type { ChartTooltipState } from "./chart-tooltip.ts";

/**
 * `[chartTooltipTitle]`: the heading of the tooltip's content (the app's `div`,
 * `data-charts-part="tooltip-title"`), inside `[chartTooltip]`. With no content of the app's it
 * writes the target's place along the axis its series is laid on with the root's `format` (a
 * category, a date, a number), and nothing without one.
 */
@Component({
    selector: "[chartTooltipTitle]",
    exportAs: "chartTooltipTitle",
    template: `<ng-content>{{ title() }}</ng-content>`,
})
export class ChartTooltipTitle<T extends ChartTypes = ChartTypes> {
    /** the tooltip's state, null while there is no point */
    readonly state: Signal<ChartTooltipState<T> | null>;
    /** @internal */
    protected readonly title: Signal<string>;

    constructor() {
        const element = injectHost<HTMLElement>();
        const tooltip = injectTooltip("chartTooltipTitle");
        this.state =
            tooltip.state as unknown as Signal<ChartTooltipState<T> | null>;
        this.title = tooltip.title;
        bindAttributes(element, () => ({
            "data-charts-part": "tooltip-title",
        }));
    }
}
