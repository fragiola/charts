// The context of a `Chart.Crosshair`: its state, as a getter, for its line and markers.
import { getContext, hasContext, setContext } from "svelte";
import type { ChartCrosshairState } from "../components/chart-crosshair.svelte";

const CROSSHAIR = Symbol("ChartCrosshair");

/** @internal What a crosshair gives its parts. */
export interface CrosshairContextValue {
    readonly state: ChartCrosshairState;
}

export function setCrosshairContext(value: CrosshairContextValue): void {
    setContext(CROSSHAIR, value);
}

/** The enclosing `Chart.Crosshair`'s; throws outside one (a wiring mistake). */
export function useCrosshairContext(part: string): CrosshairContextValue {
    if (!hasContext(CROSSHAIR)) {
        throw new Error(`Chart.${part} must be inside <Chart.Crosshair>`);
    }
    return getContext<CrosshairContextValue>(CROSSHAIR);
}
