import {
    axisValueText,
    type ChartTypes,
    type Hover,
    type HoverTarget,
    type PlotRect,
    placeTooltip,
    type TooltipAlign,
    type TooltipSide,
    tooltipAnchor,
} from "@fragiola/charts";
import {
    type ComputedRef,
    computed,
    h,
    type InjectionKey,
    inject,
    onMounted,
    onUpdated,
    provide,
    shallowRef,
} from "vue";
import {
    useEngineValue,
    useModelValue,
    useSeriesOf,
} from "../composables/internal.ts";
import { useChartFormat } from "../composables/use-chart-format.ts";
import { useChartHover } from "../composables/use-chart-hover.ts";
import {
    type ChartComponent,
    definePrimitive,
    type PrimitiveProps,
    type SlotFunction,
} from "../utils/primitive.ts";
import {
    dataAttributes,
    elementRef,
    px,
    type RenderSlot,
    renderElement,
} from "../utils/render.ts";
import { ChartTooltipItem } from "./chart-tooltip-item.ts";
import { ChartTooltipTitle } from "./chart-tooltip-title.ts";

/** The tooltip's state. */
export interface ChartTooltipState<T extends ChartTypes = ChartTypes> {
    /** the point under the pointer (with `scope="axis"` and none: the first of `points`) */
    readonly target: HoverTarget<T>;
    /**
     * the points the tooltip is for: the one under the pointer (`scope="point"`), or every
     * visible series' point at its place on the category or x axis (`scope="axis"`), in the
     * series' order
     */
    readonly points: readonly HoverTarget<T>[];
    readonly scope: "point" | "axis";
    readonly hover: Hover<T>;
    readonly plot: PlotRect;
    /** the side of its anchor the tooltip is on: the one asked for, or the opposite after a flip */
    readonly side: TooltipSide;
    readonly align: TooltipAlign;
}

export interface ChartTooltipProps extends PrimitiveProps {
    /**
     * what it shows: `"point"` (default), the point under the pointer; `"axis"`, every series'
     * point at that place (`state.points`), anchored on the place along the axis and on the
     * pointer across it
     */
    scope?: "point" | "axis" | undefined;
    /** the side of the anchor it opens on (default `"right"`); it flips when it does not fit */
    side?: TooltipSide | undefined;
    /** where it sits along that side: `"start"`, `"center"` (default) or `"end"` */
    align?: TooltipAlign | undefined;
    /** the gap between the anchor and the tooltip, in pixels (default 8) */
    offset?: number | undefined;
}

export interface ChartTooltipSlots<T extends ChartTypes = ChartTypes>
    extends RenderSlot<ChartTooltipState<T>> {
    /**
     * the tooltip's content, given its state (`target`, `points`): the app's text, with the
     * tooltip's parts or the app's own elements. Without it: a `Chart.TooltipTitle` (the place's
     * value along the axis), then a `Chart.TooltipItem` per point (`data-series-id`,
     * `data-series-index`) holding a marker, the series' id (the app's own string) and its
     * values; the values are written by the `format` of `Chart.Root`, and the title and values
     * are left out without one
     */
    default?: SlotFunction<ChartTooltipState<T>>;
}

/** What the tooltip's inner parts read: its state, and how the root's `format` writes a value. */
export interface TooltipInjection {
    readonly state: ChartTooltipState;
    /** one value of an axis as the root's `format` writes it; undefined: the root has none */
    readonly text:
        | ((axisId: string | undefined, value: number) => string)
        | undefined;
}

const TooltipKey: InjectionKey<ComputedRef<TooltipInjection | undefined>> =
    Symbol("ChartTooltip");

/** @internal The enclosing `Chart.Tooltip`'s state and value writer; throws outside one. */
export function useTooltipInjection(
    part: string,
): ComputedRef<TooltipInjection | undefined> {
    const tooltip = inject(TooltipKey, null);
    if (!tooltip)
        throw new Error(`Chart.${part} must be inside <Chart.Tooltip>`);
    return tooltip;
}

const NO_POINTS: readonly HoverTarget[] = Object.freeze([]);
const NO_SIZE = Object.freeze({ width: 0, height: 0 });

/**
 * `Chart.Tooltip`: a `div` over the chart beside the hovered point, rendered only while there is
 * one. It is placed by the part: on `side` at `offset` pixels, flipped to the opposite side when
 * it would leave the plot, and kept inside the plot (`placeTooltip`), with a structural
 * `transform`. `data-side` and `data-align` say where it ended. Its content, look and words are
 * the app's.
 */
export const ChartTooltip: ChartComponent<
    ChartTooltipProps,
    ChartTooltipSlots
> = definePrimitive<ChartTooltipProps, ChartTooltipSlots>(
    "Tooltip",
    ["scope", "side", "align", "offset", "as"],
    (props, { attrs, slots }) => {
        const hover = useChartHover();
        const axisPoints = useEngineValue(["hover", "view"], (engine) =>
            props.scope === "axis" ? engine.get("hover-points") : NO_POINTS,
        );
        const target = computed(
            () => hover.value?.target ?? axisPoints.value[0],
        );
        const plot = useEngineValue(
            ["view"],
            (engine) => engine.get("view").plot,
        );
        const series = useSeriesOf(() => target.value?.seriesId);
        const size = shallowRef<{ width: number; height: number }>(NO_SIZE);
        let element: HTMLElement | null = null;
        const measure = () => {
            if (!element) return;
            const width = element.offsetWidth ?? 0;
            const height = element.offsetHeight ?? 0;
            const before = size.value;
            if (width !== before.width || height !== before.height) {
                size.value = { width, height };
            }
        };
        onMounted(measure);
        onUpdated(measure);
        const attach = elementRef((node) => {
            element = node as HTMLElement;
            measure();
            const Observer = node.ownerDocument.defaultView?.ResizeObserver;
            const observer = Observer ? new Observer(measure) : undefined;
            observer?.observe(node);
            return () => {
                observer?.disconnect();
                if (element === node) element = null;
            };
        });
        const points = computed(() =>
            props.scope === "axis"
                ? axisPoints.value
                : target.value
                  ? [target.value]
                  : NO_POINTS,
        );
        const format = useChartFormat();
        const axisBy = useEngineValue(
            ["view"],
            (engine) => engine.get("view").axisBy,
        );
        const axes = useModelValue((state) => state.axes);
        const text = computed(() => {
            const by = format.value;
            return by
                ? (axisId: string | undefined, value: number) =>
                      axisValueText(by, axisBy.value, axes.value, axisId, value)
                : undefined;
        });
        const placement = computed(() => {
            const now = hover.value;
            const point = target.value;
            if (!now || !point) return undefined;
            const scope = props.scope ?? "point";
            const placed = placeTooltip({
                anchor: tooltipAnchor(scope, now, point, series.value),
                size: size.value,
                bounds: plot.value,
                side: props.side ?? "right",
                align: props.align ?? "center",
                ...(props.offset === undefined ? {} : { offset: props.offset }),
            });
            const state: ChartTooltipState = {
                target: point,
                points: points.value,
                scope,
                hover: now,
                plot: plot.value,
                side: placed.side,
                align: placed.align,
            };
            return { state, placed };
        });
        provide(
            TooltipKey,
            computed(() => {
                const now = placement.value;
                return now ? { state: now.state, text: text.value } : undefined;
            }),
        );
        return () => {
            const now = placement.value;
            if (!now) return null;
            const { state, placed } = now;
            const { target: point, scope } = state;
            return renderElement({
                tag: "div",
                as: props.as,
                attrs,
                render: slots.render,
                state,
                ref: attach,
                props: dataAttributes({
                    "charts-part": "tooltip",
                    "series-id": point.seriesId,
                    "series-index": series.value?.index,
                    index: point.index,
                    scope,
                    side: placed.side,
                    align: placed.align,
                }),
                style: {
                    position: "absolute",
                    left: px(0),
                    top: px(0),
                    transform: `translate(${Math.round(placed.x)}px, ${Math.round(placed.y)}px)`,
                    pointerEvents: "none",
                },
                children: () =>
                    slots.default
                        ? slots.default(state)
                        : [
                              text.value ? h(ChartTooltipTitle) : null,
                              ...state.points.map((item) =>
                                  h(ChartTooltipItem, {
                                      key: item.seriesId,
                                      point: item,
                                  }),
                              ),
                          ],
            });
        };
    },
);
