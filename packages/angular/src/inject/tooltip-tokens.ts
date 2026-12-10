// The tooltip and the tooltip item the parts inside `[chartTooltip]` and `[chartTooltipItem]`
// read (`[chartTooltipTitle]`, `[chartTooltipMarker]`, `[chartTooltipLabel]`, `[chartTooltipValue]`).
import { InjectionToken, inject, type Signal } from "@angular/core";
import type {
    ChartTypes,
    HoverTarget,
    PointValueField,
    PointValues,
    SeriesKind,
} from "@fragiola/charts";
import type { ChartTooltipState } from "../components/chart-tooltip.ts";

/** A tooltip item's state: its point, its series and the values its series shows. */
export interface ChartTooltipItemState<T extends ChartTypes = ChartTypes> {
    readonly point: HoverTarget<T>;
    /** its series' place among the document's series, from 1 (`data-series-index`) */
    readonly seriesIndex: number | undefined;
    /** what its series draws (`data-kind`) */
    readonly kind: SeriesKind | undefined;
    /** the point is the tooltip's target, the one it is anchored on (`data-target`) */
    readonly target: boolean;
    /** its place, its value and the other values its series draws (`pointValues`) */
    readonly values: PointValues<T>;
    readonly tooltip: ChartTooltipState<T>;
}

/** A tooltip value's state: its item's, and the value it shows. */
export interface ChartTooltipValueState<T extends ChartTypes = ChartTypes>
    extends ChartTooltipItemState<T> {
    /** the field it shows (`data-field`); undefined: the point's own value */
    readonly field: PointValueField | undefined;
    readonly value: number;
    /** the axis whose format writes it */
    readonly axisId: T["axisId"] | undefined;
}

/** @internal What the tooltip's inner parts read from the enclosing `[chartTooltip]`. */
export interface TooltipContext {
    readonly state: Signal<ChartTooltipState | null>;
    /** the place along the axis as the root's `format` writes it; empty without one */
    readonly title: Signal<string>;
    /** one value of an axis as the root's `format` writes it; undefined: the root has none */
    readonly text: Signal<
        ((axisId: string | undefined, value: number) => string) | undefined
    >;
}

/** @internal The enclosing `[chartTooltip]`. */
export const CHART_TOOLTIP = new InjectionToken<TooltipContext>("ChartTooltip");

/** @internal The state of the enclosing `[chartTooltipItem]`. */
export const CHART_TOOLTIP_ITEM = new InjectionToken<
    Signal<ChartTooltipItemState>
>("ChartTooltipItem");

/** @internal The enclosing `[chartTooltip]`; throws outside one. */
export function injectTooltip(part: string): TooltipContext {
    const tooltip = inject(CHART_TOOLTIP, { optional: true });
    if (!tooltip) throw new Error(`[${part}] must be inside [chartTooltip]`);
    return tooltip;
}

/** @internal The enclosing `[chartTooltipItem]`'s state; throws outside one. */
export function injectTooltipItem(part: string): Signal<ChartTooltipItemState> {
    const item = inject(CHART_TOOLTIP_ITEM, { optional: true });
    if (!item) throw new Error(`[${part}] must be inside [chartTooltipItem]`);
    return item;
}
