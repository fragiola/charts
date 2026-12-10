import { Directive, type Signal } from "@angular/core";
import type { ChartTypes } from "@fragiola/charts";
import {
    type ChartTooltipItemState,
    injectTooltipItem,
} from "../inject/tooltip-tokens.ts";
import {
    bindAttributes,
    bindBaseAttributes,
} from "../utils/bind-attributes.ts";
import { injectHost } from "../utils/host.ts";

/**
 * `[chartTooltipMarker]`: the series' swatch (the app's `span`,
 * `data-charts-part="tooltip-marker"`), hidden from assistive technology (`aria-hidden="true"`
 * unless the app gives its own), inside `[chartTooltipItem]`. Empty and unstyled: the app draws it,
 * from its state or the item's `data-series-index`.
 */
@Directive({ selector: "[chartTooltipMarker]", exportAs: "chartTooltipMarker" })
export class ChartTooltipMarker<T extends ChartTypes = ChartTypes> {
    /** the item's state */
    readonly state: Signal<ChartTooltipItemState<T>>;

    constructor() {
        const element = injectHost<HTMLElement>();
        this.state = injectTooltipItem(
            "chartTooltipMarker",
        ) as unknown as Signal<ChartTooltipItemState<T>>;
        bindAttributes(element, () => ({
            "data-charts-part": "tooltip-marker",
        }));
        bindBaseAttributes(element, () => ({ "aria-hidden": "true" }));
    }
}
