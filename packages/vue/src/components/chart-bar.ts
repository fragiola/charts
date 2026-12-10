import {
    type BarOrientation,
    type BarRect,
    type ChartTypes,
    type PointFields,
    pointFields,
} from "@fragiola/charts";
import {
    useChartInternal,
    useEngineValue,
    useModelValue,
    useSeriesOf,
} from "../composables/internal.ts";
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

/** A bar's state. */
export interface ChartBarState<T extends ChartTypes = ChartTypes> {
    readonly bar: BarRect;
    readonly seriesId: T["seriesId"];
    /** its series' place among the document's series, from 1 (`data-series-index`) */
    readonly seriesIndex: number;
    /** which way it grows (`data-orientation`) */
    readonly orientation: BarOrientation;
    /** it is a layer of a stack (`data-stacked`) */
    readonly stacked: boolean;
    /**
     * where a floating bar starts on its value axis (its series' `fields.base`); undefined: it
     * starts at zero, or at its layer below in a stack
     */
    readonly base: number | undefined;
    /** a floating bar ends below its base (`data-decreasing`: a waterfall's negative step) */
    readonly decreasing: boolean;
    /** its point's other values, when its series has fields (`{ base, delta, total }`) */
    readonly fields: PointFields | undefined;
    readonly selected: boolean;
    /** the pointer is over this bar's point */
    readonly hovered: boolean;
}

export interface ChartBarProps extends PrimitiveProps {
    bar: BarRect;
}

export type ChartBarSlots<T extends ChartTypes = ChartTypes> = RenderSlot<
    ChartBarState<T>
>;

/**
 * `Chart.Bar`: one bar's `rect`, placed by the engine: grouped or stacked, vertical or
 * horizontal, as the document says; a floating bar from its series' `fields.base`.
 * `data-negative` marks a value under zero, `data-decreasing` a floating bar that ends below its
 * base.
 */
export const ChartBar: ChartComponent<ChartBarProps, ChartBarSlots> =
    definePrimitive<ChartBarProps, ChartBarSlots>(
        "Bar",
        ["bar", "as"],
        (props, { attrs, slots }) => {
            const internal = useChartInternal();
            const series = useSeriesOf(() => props.bar.seriesId);
            const selected = useModelValue((state) =>
                state.selection.some(
                    (point) =>
                        point.seriesId === props.bar.seriesId &&
                        point.index === props.bar.index,
                ),
            );
            const hovered = useEngineValue(["hover"], (engine) => {
                const target = engine.get("hover")?.target;
                return (
                    target?.seriesId === props.bar.seriesId &&
                    target.index === props.bar.index
                );
            });
            return () => {
                const { bar } = props;
                const orientation = series.value?.orientation ?? "vertical";
                const stacked = series.value?.stack !== undefined;
                const decreasing =
                    bar.base !== undefined && bar.value < bar.base;
                const state: ChartBarState = {
                    bar,
                    seriesId: bar.seriesId,
                    seriesIndex: series.value?.index ?? 0,
                    orientation,
                    stacked,
                    base: bar.base,
                    decreasing,
                    fields: pointFields(
                        internal.current.value.data.get(bar.seriesId),
                        bar.index,
                    ),
                    selected: selected.value,
                    hovered: hovered.value,
                };
                return renderElement({
                    tag: "rect",
                    as: props.as,
                    attrs,
                    render: slots.render,
                    state,
                    props: {
                        ...dataAttributes({
                            "charts-part": "bar",
                            "series-id": bar.seriesId,
                            "series-index": series.value?.index,
                            index: bar.index,
                            orientation,
                            stacked,
                            selected: state.selected,
                            hovered: state.hovered,
                            negative: bar.value < 0,
                            decreasing,
                        }),
                        x: bar.x,
                        y: bar.y,
                        width: bar.width,
                        height: bar.height,
                    },
                });
            };
        },
    );
