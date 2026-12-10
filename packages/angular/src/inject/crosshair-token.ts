import { InjectionToken, inject, type Signal } from "@angular/core";
import type {
    ChartTypes,
    Hover,
    HoverTarget,
    PlotRect,
} from "@fragiola/charts";

/** The crosshair's state: the hover and the plot. */
export interface ChartCrosshairState<T extends ChartTypes = ChartTypes> {
    readonly hover: Hover<T>;
    readonly plot: PlotRect;
    /** a point is under the pointer */
    readonly targeted: boolean;
    /**
     * the points the crosshair shows: the one under the pointer (`scope="point"`), or every
     * visible series' point at its place on the category or x axis (`scope="axis"`)
     */
    readonly points: readonly HoverTarget<T>[];
}

/** @internal The state of the enclosing `[chartCrosshair]` (null while nothing is hovered). */
export const CHART_CROSSHAIR = new InjectionToken<
    Signal<ChartCrosshairState | null>
>("ChartCrosshair");

/** @internal The enclosing `[chartCrosshair]`'s state; throws outside one. */
export function injectCrosshair(
    part: string,
): Signal<ChartCrosshairState | null> {
    const state = inject(CHART_CROSSHAIR, { optional: true });
    if (!state) throw new Error(`[${part}] must be inside [chartCrosshair]`);
    return state;
}
