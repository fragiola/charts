import type {
    ChartTypes,
    Hover,
    HoverTarget,
    PlotRect,
} from "@fragiola/charts";
import {
    type ComputedRef,
    computed,
    h,
    type InjectionKey,
    inject,
    provide,
} from "vue";
import { useEngineValue } from "../composables/internal.ts";
import { useChartHover } from "../composables/use-chart-hover.ts";
import {
    type ChartComponent,
    definePrimitive,
    type PrimitiveProps,
    type SlotFunction,
} from "../utils/primitive.ts";
import {
    dataAttributes,
    type RenderSlot,
    renderElement,
} from "../utils/render.ts";
import { ChartCrosshairLine } from "./chart-crosshair-line.ts";
import { ChartCrosshairMarker } from "./chart-crosshair-marker.ts";

/** The crosshair's state: the hover (never null while the crosshair is rendered) and the plot. */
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

export interface ChartCrosshairProps extends PrimitiveProps {
    /**
     * which points it shows: `"point"` (default), the one under the pointer; `"axis"`, every
     * series' point at that place
     */
    scope?: "point" | "axis" | undefined;
}

export interface ChartCrosshairSlots<T extends ChartTypes = ChartTypes>
    extends RenderSlot<ChartCrosshairState<T>> {
    /**
     * the crosshair's parts, given its state (`state.points`). Without it: a
     * `Chart.CrosshairLine` and a `Chart.CrosshairMarker` per point of the scope
     */
    default?: SlotFunction<ChartCrosshairState<T>>;
}

/** The state of the enclosing `Chart.Crosshair`. */
export const CrosshairKey: InjectionKey<ComputedRef<ChartCrosshairState>> =
    Symbol("ChartCrosshair");

/** @internal The enclosing `Chart.Crosshair`'s state; throws outside one. */
export function useCrosshairInjection(
    part: string,
): ComputedRef<ChartCrosshairState> {
    const state = inject(CrosshairKey, null);
    if (!state)
        throw new Error(`Chart.${part} must be inside <Chart.Crosshair>`);
    return state;
}

const NO_POINTS: readonly HoverTarget[] = Object.freeze([]);

/**
 * `Chart.Crosshair`: a `g` rendered only while the pointer is over the plot. The only parts that
 * render again on a pointer move are the crosshair and the tooltip.
 */
export const ChartCrosshair: ChartComponent<
    ChartCrosshairProps,
    ChartCrosshairSlots
> = definePrimitive<ChartCrosshairProps, ChartCrosshairSlots>(
    "Crosshair",
    ["scope", "as"],
    (props, { attrs, slots }) => {
        const hover = useChartHover();
        const plot = useEngineValue(
            ["view"],
            (engine) => engine.get("view").plot,
        );
        const points = useEngineValue(["hover", "view"], (engine) =>
            props.scope === "axis"
                ? engine.get("hover-points")
                : (engine.get("hover")?.target ?? null),
        );
        const state = computed((): ChartCrosshairState | null => {
            const now = hover.value;
            if (!now) return null;
            const shown = points.value;
            return {
                hover: now,
                plot: plot.value,
                targeted: now.target !== null,
                points: Array.isArray(shown)
                    ? shown
                    : shown
                      ? [shown as HoverTarget]
                      : NO_POINTS,
            };
        });
        provide(CrosshairKey, state as ComputedRef<ChartCrosshairState>);
        return () => {
            const current = state.value;
            if (!current) return null;
            const scope = props.scope ?? "point";
            return renderElement({
                tag: "g",
                as: props.as,
                attrs,
                render: slots.render,
                state: current,
                props: {
                    ...dataAttributes({
                        "charts-part": "crosshair",
                        scope,
                        targeted: current.targeted,
                    }),
                    "pointer-events": "none",
                },
                children: () =>
                    slots.default
                        ? slots.default(current)
                        : [
                              h(ChartCrosshairLine),
                              ...current.points.map((point) =>
                                  h(ChartCrosshairMarker, {
                                      key: point.seriesId,
                                      point,
                                  }),
                              ),
                          ],
            });
        };
    },
);
