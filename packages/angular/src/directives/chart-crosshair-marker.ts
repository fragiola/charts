import { computed, Directive, input, type Signal } from "@angular/core";
import type { ChartTypes, HoverTarget } from "@fragiola/charts";
import {
    type ChartCrosshairState,
    injectCrosshair,
} from "../inject/crosshair-token.ts";
import { injectChartInternal, seriesOf } from "../inject/internal.ts";
import {
    attributeValues,
    bindAttributes,
    bindBaseAttributes,
    dataAttributes,
} from "../utils/bind-attributes.ts";
import { bindPresence } from "../utils/bind-presence.ts";
import { injectHost } from "../utils/host.ts";

/** A crosshair marker's state: the crosshair's, and the point it is on. */
export interface ChartCrosshairMarkerState<T extends ChartTypes = ChartTypes>
    extends ChartCrosshairState<T> {
    readonly point: HoverTarget<T>;
    /** its series' place among the document's series, from 1 (`data-series-index`) */
    readonly seriesIndex: number;
}

/** A bare `chartCrosshairMarker` attribute is no point: the one under the pointer. */
const pointInput = (value: HoverTarget | "" | null | undefined) =>
    value === "" || value === null ? undefined : value;

/**
 * `[chartCrosshairMarker]`: a `circle` (the app's) on a hovered point, inside `[chartCrosshair]`;
 * out of the document without one. Its radius is the `r` attribute, 4 until the app gives its own,
 * as an attribute or in CSS.
 */
@Directive({
    selector: "[chartCrosshairMarker]",
    exportAs: "chartCrosshairMarker",
})
export class ChartCrosshairMarker<T extends ChartTypes = ChartTypes> {
    /** the point it marks (`[chartCrosshairMarker]="point"`; default: the one under the pointer) */
    readonly point = input<
        HoverTarget<T> | undefined,
        HoverTarget<T> | "" | null | undefined
    >(undefined, {
        alias: "chartCrosshairMarker",
        transform: pointInput as (
            value: HoverTarget<T> | "" | null | undefined,
        ) => HoverTarget<T> | undefined,
    });
    /** the marker's state, null without a point */
    readonly state: Signal<ChartCrosshairMarkerState<T> | null>;

    constructor() {
        const element = injectHost<SVGCircleElement>();
        const internal = injectChartInternal();
        const crosshair = injectCrosshair("chartCrosshairMarker");
        const target = computed(
            (): HoverTarget | null =>
                (this.point() as HoverTarget | undefined) ??
                crosshair()?.hover.target ??
                null,
        );
        const series = seriesOf(internal, () => target()?.seriesId);
        this.state = computed(() => {
            const state = crosshair();
            const point = target();
            if (!state || !point) return null;
            return { ...state, point, seriesIndex: series()?.index ?? 0 };
        }) as unknown as Signal<ChartCrosshairMarkerState<T> | null>;
        bindPresence(element, () => target() !== null);
        bindAttributes(element, () => {
            const point = target();
            if (!point) return {};
            return {
                ...dataAttributes({
                    "charts-part": "crosshair-marker",
                    "series-id": point.seriesId,
                    "series-index": series()?.index,
                    index: point.index,
                }),
                ...attributeValues({ cx: point.px, cy: point.py }),
            };
        });
        bindBaseAttributes(element, () => ({ r: "4" }));
    }
}
