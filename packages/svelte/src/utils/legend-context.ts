// The context of a legend item's parts: the enclosing `Chart.LegendItem`'s state, as a getter
// (packages/react's `LegendItemContext`).

import { getContext, hasContext, setContext } from "svelte";
import type { ChartLegendItemState } from "../runes/use-chart-legend-item.svelte.js";

/** @internal The series a part inside `Chart.LegendItem` belongs to: a getter. */
export interface LegendItemContextValue {
    readonly state: ChartLegendItemState;
}

const LEGEND_ITEM = Symbol("ChartLegendItem");

export function setLegendItemContext(value: LegendItemContextValue): void {
    setContext(LEGEND_ITEM, value);
}

/** The enclosing `Chart.LegendItem`'s context; throws outside one (a wiring mistake). */
export function useLegendItemContext(part: string): LegendItemContextValue {
    if (!hasContext(LEGEND_ITEM)) {
        throw new Error(`Chart.${part} must be inside <Chart.LegendItem>`);
    }
    return getContext<LegendItemContextValue>(LEGEND_ITEM);
}
