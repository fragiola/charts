import type { ChartTypes, HoverTarget } from "@fragiola/charts";
import { useSeriesOf } from "../composables/internal.ts";
import {
    type ChartComponent,
    definePrimitive,
    type PrimitiveProps,
} from "../utils/primitive.ts";
import {
    dataAttributes,
    type RenderSlot,
    renderElement,
} from "../utils/render.ts";
import {
    type ChartCrosshairState,
    useCrosshairInjection,
} from "./chart-crosshair.ts";

/** A crosshair marker's state: the crosshair's, and the point it is on. */
export interface ChartCrosshairMarkerState<T extends ChartTypes = ChartTypes>
    extends ChartCrosshairState<T> {
    readonly point: HoverTarget<T>;
    /** its series' place among the document's series, from 1 (`data-series-index`) */
    readonly seriesIndex: number;
}

export interface ChartCrosshairMarkerProps<T extends ChartTypes = ChartTypes>
    extends PrimitiveProps {
    /** the point it marks (default: the one under the pointer); one of `state.points` */
    point?: HoverTarget<T> | undefined;
}

export type ChartCrosshairMarkerSlots<T extends ChartTypes = ChartTypes> =
    RenderSlot<ChartCrosshairMarkerState<T>>;

/**
 * `Chart.CrosshairMarker`: a `circle` on a hovered point (none without one). Its radius is the
 * `r` attribute, 4 until the app gives its own, as a prop or in CSS.
 */
export const ChartCrosshairMarker: ChartComponent<
    ChartCrosshairMarkerProps,
    ChartCrosshairMarkerSlots
> = definePrimitive<ChartCrosshairMarkerProps, ChartCrosshairMarkerSlots>(
    "CrosshairMarker",
    ["point", "as"],
    (props, { attrs, slots }) => {
        const crosshair = useCrosshairInjection("CrosshairMarker");
        const target = (): HoverTarget | null =>
            props.point ?? crosshair.value.hover.target;
        const series = useSeriesOf(() => target()?.seriesId);
        return () => {
            const point = target();
            if (!point) return null;
            return renderElement({
                tag: "circle",
                as: props.as,
                attrs,
                render: slots.render,
                state: {
                    ...crosshair.value,
                    point,
                    seriesIndex: series.value?.index ?? 0,
                },
                props: {
                    ...dataAttributes({
                        "charts-part": "crosshair-marker",
                        "series-id": point.seriesId,
                        "series-index": series.value?.index,
                        index: point.index,
                    }),
                    cx: point.px,
                    cy: point.py,
                    r: 4,
                },
            });
        };
    },
);
