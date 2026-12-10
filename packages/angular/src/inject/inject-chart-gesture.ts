import type { Signal } from "@angular/core";
import {
    type ChartInternal,
    engineValue,
    injectChartInternal,
} from "./internal.ts";

/** The gesture under way, from the engine's view state. */
export interface ChartGesture {
    readonly panning: boolean;
    readonly brushing: boolean;
    readonly zooming: boolean;
    /** a layout's own drag (a map's pan, a globe's turn): `engine.is("pressing")` */
    readonly pressing: boolean;
}

const IDLE: ChartGesture = Object.freeze({
    panning: false,
    brushing: false,
    zooming: false,
    pressing: false,
});

const sameGesture = (a: ChartGesture, b: ChartGesture) =>
    a.panning === b.panning &&
    a.brushing === b.brushing &&
    a.zooming === b.zooming &&
    a.pressing === b.pressing;

/** @internal The gesture of a chart (the root reads its own). */
export function chartGesture(internal: ChartInternal): Signal<ChartGesture> {
    return engineValue(
        internal,
        ["gesture", "view"],
        (engine) => {
            const panning = engine.is("panning");
            const brushing = engine.is("brushing");
            const zooming = engine.is("zooming");
            const pressing = engine.is("pressing");
            if (!panning && !brushing && !zooming && !pressing) return IDLE;
            return { panning, brushing, zooming, pressing };
        },
        sameGesture,
    );
}

/** The gesture under way, as a signal that changes only when one starts or ends. */
export function injectChartGesture(): Signal<ChartGesture> {
    return chartGesture(injectChartInternal());
}
