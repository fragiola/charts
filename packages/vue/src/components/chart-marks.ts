import {
    type ChartTypes,
    isBufferView,
    type LayoutView,
    layoutStep,
    type Mark,
} from "@fragiola/charts";
import { computed, h } from "vue";
import { useEngineValue, useModelValue } from "../composables/internal.ts";
import { useChartGesture } from "../composables/use-chart-gesture.ts";
import { useChartLayout } from "../composables/use-chart-layout.ts";
import { MemoCall, memoSlot, type ScopeNames } from "../utils/memo-call.ts";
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
import { ChartMark } from "./chart-mark.ts";

/** The marks layer's state. */
export interface ChartMarksState {
    readonly count: number;
}

export interface ChartMarksProps<T extends ChartTypes = ChartTypes>
    extends PrimitiveProps {
    /** only this series' marks */
    seriesId?: T["seriesId"] | undefined;
    /** only the marks of this part (`"stem"`, `"head"`); `null`: only those of none */
    part?: string | null | undefined;
    /** only the selected marks: a canvas-drawn layout's selection in the DOM */
    selected?: boolean | undefined;
    /** only the hovered mark: a canvas-drawn layout's hover in the DOM */
    hovered?: boolean | undefined;
}

export interface ChartMarksSlots extends RenderSlot<ChartMarksState> {
    /** called per mark (`<Chart.Mark :mark="mark" />`); without it, a bare `Chart.Mark` */
    default?: SlotFunction<{ mark: Mark }>;
}

const NAMES: ScopeNames = ["mark"];
const defaultMark = (scope: { mark: Mark }) =>
    h(ChartMark, { mark: scope.mark });

/**
 * `Chart.Marks`: a `g` with one `Chart.Mark` (or the app's slot) per mark of the chart's layout,
 * in drawing order. During a zoom, a pan or a layout's drag the marks drawn at rest stay, and one
 * transform on the layer follows the viewport (`layoutStep`); they are drawn again at rest.
 */
export const ChartMarks: ChartComponent<ChartMarksProps, ChartMarksSlots> =
    definePrimitive<ChartMarksProps, ChartMarksSlots>(
        "Marks",
        ["seriesId", "part", "selected", "hovered", "as"],
        (props, { attrs, slots }) => {
            const current = useChartLayout();
            const gesture = useChartGesture();
            let atRest: LayoutView | undefined;
            const drawn = computed(() => {
                const { zooming, panning, pressing } = gesture.value;
                const step = layoutStep(
                    atRest,
                    current.value,
                    (zooming || panning || pressing) &&
                        props.hovered === undefined &&
                        props.selected === undefined,
                    true,
                );
                if (!step) atRest = current.value;
                return { step, layout: step ? atRest : current.value };
            });
            const hover = useEngineValue(["hover"], (engine) =>
                props.hovered
                    ? (engine.get("hover")?.target ?? null)
                    : undefined,
            );
            const selection = useModelValue((state) =>
                props.selected ? state.selection : undefined,
            );
            const marks = computed((): readonly Mark[] => {
                const { layout } = drawn.value;
                // the hovered and selected marks are made on their own: a layout on the render
                // pipeline makes every mark as an object only when all of them are read
                if (hover.value !== undefined) {
                    const mark = hover.value
                        ? layout?.markOf(hover.value)
                        : undefined;
                    return mark ? [mark] : [];
                }
                if (selection.value) {
                    return selection.value.flatMap((point) => {
                        const mark = layout?.markOf(point);
                        return mark ? [mark] : [];
                    });
                }
                const all =
                    (layout && isBufferView(layout)
                        ? layout.allMarks
                        : layout?.marks) ?? [];
                const { seriesId, part } = props;
                if (seriesId === undefined && part === undefined) return all;
                return all.filter(
                    (mark) =>
                        (seriesId === undefined ||
                            mark.seriesId === seriesId) &&
                        (part === undefined || (mark.part ?? null) === part),
                );
            });
            const render = memoSlot(slots);
            return () => {
                const { step } = drawn.value;
                const call = render() ?? defaultMark;
                return renderElement({
                    tag: "g",
                    as: props.as,
                    attrs,
                    render: slots.render,
                    state: { count: marks.value.length },
                    props: {
                        ...dataAttributes({ "charts-part": "marks" }),
                        ...(step
                            ? {
                                  transform: `matrix(${step.x.k} 0 0 ${step.y.k} ${step.x.t} ${step.y.t})`,
                              }
                            : {}),
                    },
                    children: () =>
                        marks.value.map((mark) =>
                            h(MemoCall, {
                                key: `${mark.seriesId}\u0000${mark.index}\u0000${mark.part ?? ""}`,
                                render: call,
                                names: NAMES,
                                a: mark,
                            }),
                        ),
                });
            };
        },
        { booleans: ["selected", "hovered"] },
    );
