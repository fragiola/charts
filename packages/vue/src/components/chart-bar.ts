import type { BarOrientation, BarRect, ChartTypes } from "@fragiola/charts";
import {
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
 * horizontal, as the document says. `data-negative` marks a value under zero.
 */
export const ChartBar: ChartComponent<ChartBarProps, ChartBarSlots> =
    definePrimitive<ChartBarProps, ChartBarSlots>(
        "Bar",
        ["bar", "as"],
        (props, { attrs, slots }) => {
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
                const state: ChartBarState = {
                    bar,
                    seriesId: bar.seriesId,
                    seriesIndex: series.value?.index ?? 0,
                    orientation,
                    stacked,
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
