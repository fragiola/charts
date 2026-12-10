// The legend item a part inside `[chartLegendItem]` reads (`[chartLegendMarker]`,
// `[chartLegendLabel]`).
import { InjectionToken, inject, type Signal } from "@angular/core";
import type { ChartLegendItemState } from "./inject-chart-legend-item.ts";

/** @internal The state of the enclosing `[chartLegendItem]`. */
export const CHART_LEGEND_ITEM = new InjectionToken<
    Signal<ChartLegendItemState>
>("ChartLegendItem");

/** @internal The enclosing `[chartLegendItem]`'s state; throws outside one. */
export function injectLegendItem(part: string): Signal<ChartLegendItemState> {
    const item = inject(CHART_LEGEND_ITEM, { optional: true });
    if (!item) throw new Error(`[${part}] must be inside [chartLegendItem]`);
    return item;
}
