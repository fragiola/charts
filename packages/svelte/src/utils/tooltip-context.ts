// The contexts of a tooltip's parts: the enclosing `Chart.Tooltip`'s state and value writer, and
// the enclosing `Chart.TooltipItem`'s state, as getters (packages/react's `TooltipContext` and
// `TooltipItemContext`).

import { getContext, hasContext, setContext } from "svelte";
import type { ChartTooltipState } from "../components/chart-tooltip.svelte";
import type { ChartTooltipItemState } from "../components/chart-tooltip-item.svelte";

/** @internal What a part inside `Chart.Tooltip` reads: getters. */
export interface TooltipContextValue {
    readonly state: ChartTooltipState;
    /** one value of an axis as the root's `format` writes it; undefined: the root has none */
    readonly text:
        | ((axisId: string | undefined, value: number) => string)
        | undefined;
}

/** @internal The point a part inside `Chart.TooltipItem` belongs to: a getter. */
export interface TooltipItemContextValue {
    readonly state: ChartTooltipItemState;
}

const TOOLTIP = Symbol("ChartTooltip");
const TOOLTIP_ITEM = Symbol("ChartTooltipItem");

export function setTooltipContext(value: TooltipContextValue): void {
    setContext(TOOLTIP, value);
}

/** The enclosing `Chart.Tooltip`'s context; throws outside one (a wiring mistake). */
export function useTooltipContext(part: string): TooltipContextValue {
    if (!hasContext(TOOLTIP)) {
        throw new Error(`Chart.${part} must be inside <Chart.Tooltip>`);
    }
    return getContext<TooltipContextValue>(TOOLTIP);
}

export function setTooltipItemContext(value: TooltipItemContextValue): void {
    setContext(TOOLTIP_ITEM, value);
}

/** The enclosing `Chart.TooltipItem`'s context; throws outside one. */
export function useTooltipItemContext(part: string): TooltipItemContextValue {
    if (!hasContext(TOOLTIP_ITEM)) {
        throw new Error(`Chart.${part} must be inside <Chart.TooltipItem>`);
    }
    return getContext<TooltipItemContextValue>(TOOLTIP_ITEM);
}
