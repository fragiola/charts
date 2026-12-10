// The contexts of an axis' parts: the enclosing `Chart.Axis`' state and the enclosing
// `Chart.AxisTick`'s, as getters (packages/react's `AxisContext` and `AxisTickContext`).

import { getContext, hasContext, setContext } from "svelte";
import type { ChartAxisTickState } from "../components/chart-axis-tick.svelte";
import type { ChartAxisState } from "../runes/use-chart-axis.svelte.js";

/** @internal The axis a part inside `Chart.Axis` belongs to: a getter. */
export interface AxisContextValue {
    readonly axis: ChartAxisState;
}

/** @internal The tick a part inside `Chart.AxisTick` belongs to: a getter. */
export interface AxisTickContextValue {
    readonly state: ChartAxisTickState;
}

const AXIS = Symbol("ChartAxis");
const AXIS_TICK = Symbol("ChartAxisTick");

export function setAxisContext(value: AxisContextValue): void {
    setContext(AXIS, value);
}

/** The enclosing `Chart.Axis`' context; throws outside one (a wiring mistake). */
export function useAxisContext(part: string): AxisContextValue {
    if (!hasContext(AXIS)) {
        throw new Error(`Chart.${part} must be inside <Chart.Axis>`);
    }
    return getContext<AxisContextValue>(AXIS);
}

export function setAxisTickContext(value: AxisTickContextValue): void {
    setContext(AXIS_TICK, value);
}

/** The enclosing `Chart.AxisTick`'s context; throws outside one. */
export function useAxisTickContext(part: string): AxisTickContextValue {
    if (!hasContext(AXIS_TICK)) {
        throw new Error(`Chart.${part} must be inside <Chart.AxisTick>`);
    }
    return getContext<AxisTickContextValue>(AXIS_TICK);
}
