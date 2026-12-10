import { type Mark, markPath } from "@fragiola/charts";
import { useEngineValue, useModelValue } from "../composables/internal.ts";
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

/** A mark's state. */
export interface ChartMarkState {
    readonly mark: Mark;
    readonly selected: boolean;
    /** the pointer is over it */
    readonly hovered: boolean;
    /** it is the keyboard's focused point */
    readonly focused: boolean;
}

export interface ChartMarkProps extends PrimitiveProps {
    mark: Mark;
}

export type ChartMarkSlots = RenderSlot<ChartMarkState>;

const same = (
    point: { seriesId: string; index: number } | null | undefined,
    mark: Mark,
) => point?.seriesId === mark.seriesId && point.index === mark.index;

/**
 * `Chart.Mark`: one mark of the chart's layout as a `path` (a slice, a bar, a cell, a node, a
 * link, a region), placed by the core. Its look is the app's, from its state (`data-selected`,
 * `data-hovered`, `data-depth`, `data-part`, ...).
 */
export const ChartMark: ChartComponent<ChartMarkProps, ChartMarkSlots> =
    definePrimitive<ChartMarkProps, ChartMarkSlots>(
        "Mark",
        ["mark", "as"],
        (props, { attrs, slots }) => {
            const selected = useModelValue((state) =>
                state.selection.some((point) => same(point, props.mark)),
            );
            const focused = useModelValue((state) =>
                same(state.focusedPoint, props.mark),
            );
            const hovered = useEngineValue(["hover"], (engine) =>
                same(engine.get("hover")?.target, props.mark),
            );
            return () => {
                const { mark } = props;
                const state: ChartMarkState = {
                    mark,
                    selected: selected.value,
                    hovered: hovered.value,
                    focused: focused.value,
                };
                return renderElement({
                    tag: "path",
                    as: props.as,
                    attrs,
                    render: slots.render,
                    state,
                    props: {
                        ...dataAttributes({
                            "charts-part": "mark",
                            "series-id": mark.seriesId,
                            index: mark.index,
                            shape: mark.shape.type,
                            part: mark.part,
                            depth: mark.depth,
                            selected: state.selected,
                            hovered: state.hovered,
                            focused: state.focused,
                        }),
                        d: markPath(mark.shape),
                        // a polygon's holes, as the canvas and WebGL fill them
                        ...(mark.shape.type === "polygon"
                            ? { "fill-rule": "evenodd" }
                            : {}),
                    },
                });
            };
        },
    );
