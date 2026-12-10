import type {
    ChartTypes,
    FocusTarget,
    PlotRect,
    SeriesFocusTarget,
} from "@fragiola/charts";
import { useEngineValue, useSeriesOf } from "../composables/internal.ts";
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

/**
 * The focus indicator's state: what is focused (a point, or a series: `level`) and the plot. On a
 * point `target` is the point and its pixels; on a series it is the series and the box its data
 * takes in the plot.
 */
export type ChartFocusIndicatorState<T extends ChartTypes = ChartTypes> = {
    /** the focused series' place among the document's series, from 1 (`data-series-index`) */
    readonly seriesIndex: number;
    readonly plot: PlotRect;
} & (
    | { readonly level: "point"; readonly target: FocusTarget<T> }
    | { readonly level: "series"; readonly target: SeriesFocusTarget<T> }
);

export type ChartFocusIndicatorProps = PrimitiveProps;

export type ChartFocusIndicatorSlots<T extends ChartTypes = ChartTypes> =
    RenderSlot<ChartFocusIndicatorState<T>>;

/**
 * `Chart.FocusIndicator`: the keyboard's focus inside the plot, rendered while the plot has the
 * keyboard focus (`:focus-visible`). On a point it is a `circle` on the point, while the point is
 * in view; on a series it is a `rect` around the box the series' data takes in the plot.
 * `data-level` says which (`point`, `series`), with `data-series-id`, `data-series-index` and, for
 * a point, `data-index`. Inside `Chart.Plot`, over the marks; its look is the app's (a circle's
 * radius is the `r` attribute, 5, or a focused bubble's own radius, until the app's prop or CSS
 * `r`).
 */
export const ChartFocusIndicator: ChartComponent<
    ChartFocusIndicatorProps,
    ChartFocusIndicatorSlots
> = definePrimitive<ChartFocusIndicatorProps, ChartFocusIndicatorSlots>(
    "FocusIndicator",
    ["as"],
    (props, { attrs, slots }) => {
        const visible = useEngineValue(["focus"], (engine) =>
            engine.is("focus-visible"),
        );
        const point = useEngineValue(["view", "focus"], (engine) =>
            engine.get("focused-point"),
        );
        const series = useEngineValue(["view", "focus"], (engine) =>
            engine.get("focused-series"),
        );
        const plot = useEngineValue(
            ["view"],
            (engine) => engine.get("view").plot,
        );
        const target = (): FocusTarget | SeriesFocusTarget | undefined => {
            if (!visible.value) return undefined;
            if (point.value?.inPlot) return point.value;
            return series.value ?? undefined;
        };
        const seriesOf = useSeriesOf(() => target()?.seriesId);
        return () => {
            const shown = target();
            if (!shown) return null;
            const onPoint = shown === point.value;
            const seriesIndex = seriesOf.value?.index ?? 0;
            const shared = {
                "charts-part": "focus-indicator",
                level: onPoint ? "point" : "series",
                "series-id": shown.seriesId,
                "series-index": seriesIndex || undefined,
            };
            const state = {
                level: onPoint ? "point" : "series",
                target: shown,
                seriesIndex,
                plot: plot.value,
            } as ChartFocusIndicatorState;
            if (onPoint) {
                const focused = shown as FocusTarget;
                return renderElement({
                    tag: "circle",
                    as: props.as,
                    attrs,
                    render: slots.render,
                    state,
                    props: {
                        ...dataAttributes({ ...shared, index: focused.index }),
                        cx: focused.px,
                        cy: focused.py,
                        r: focused.r ?? 5,
                        "pointer-events": "none",
                    },
                });
            }
            const box = shown as SeriesFocusTarget;
            return renderElement({
                tag: "rect",
                as: props.as,
                attrs,
                render: slots.render,
                state,
                props: {
                    ...dataAttributes(shared),
                    x: box.x,
                    y: box.y,
                    width: box.width,
                    height: box.height,
                    "pointer-events": "none",
                },
            });
        };
    },
);
