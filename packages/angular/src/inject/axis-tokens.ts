// The axis and the tick a part inside `[chartAxis]` and `[chartAxisTick]` reads.
import { InjectionToken, inject, type Signal } from "@angular/core";
import type { ChartTypes, Tick } from "@fragiola/charts";
import type { ChartAxisState } from "./inject-chart-axis.ts";

/** A tick's state. */
export interface ChartAxisTickState<T extends ChartTypes = ChartTypes> {
    readonly tick: Tick;
    readonly axis: ChartAxisState<T>;
}

/** @internal The state of the enclosing `[chartAxis]`. */
export const CHART_AXIS = new InjectionToken<Signal<ChartAxisState>>(
    "ChartAxis",
);

/** @internal The state of the enclosing `[chartAxisTick]`. */
export const CHART_AXIS_TICK = new InjectionToken<Signal<ChartAxisTickState>>(
    "ChartAxisTick",
);

/** @internal The enclosing `[chartAxis]`' state; throws outside one (a wiring mistake). */
export function injectAxis(part: string): Signal<ChartAxisState> {
    const axis = inject(CHART_AXIS, { optional: true });
    if (!axis) throw new Error(`[${part}] must be inside [chartAxis]`);
    return axis;
}

/** @internal The enclosing `[chartAxisTick]`'s state; throws outside one. */
export function injectAxisTick(part: string): Signal<ChartAxisTickState> {
    const tick = inject(CHART_AXIS_TICK, { optional: true });
    if (!tick) throw new Error(`[${part}] must be inside [chartAxisTick]`);
    return tick;
}
