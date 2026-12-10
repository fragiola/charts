import { Directive, type Signal } from "@angular/core";
import type { ChartTypes } from "@fragiola/charts";
import type { ChartLegendItemState } from "../inject/inject-chart-legend-item.ts";
import { injectLegendItem } from "../inject/legend-tokens.ts";
import {
    bindAttributes,
    bindBaseAttributes,
} from "../utils/bind-attributes.ts";
import { injectHost } from "../utils/host.ts";

/**
 * `[chartLegendMarker]`: the series' swatch (the app's `span`, `data-charts-part="legend-marker"`),
 * hidden from assistive technology (`aria-hidden="true"` unless the app gives its own), inside
 * `[chartLegendItem]`. Empty and unstyled: the app draws it, from its state or the item's
 * `data-series-index`.
 */
@Directive({ selector: "[chartLegendMarker]", exportAs: "chartLegendMarker" })
export class ChartLegendMarker<T extends ChartTypes = ChartTypes> {
    /** the item's state */
    readonly state: Signal<ChartLegendItemState<T>>;

    constructor() {
        const element = injectHost<HTMLElement>();
        this.state = injectLegendItem("chartLegendMarker") as unknown as Signal<
            ChartLegendItemState<T>
        >;
        bindAttributes(element, () => ({
            "data-charts-part": "legend-marker",
        }));
        bindBaseAttributes(element, () => ({ "aria-hidden": "true" }));
    }
}
