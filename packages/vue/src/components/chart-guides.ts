import { type Guide, type LayoutView, layoutStep } from "@fragiola/charts";
import { computed, h } from "vue";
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
import { ChartGuide } from "./chart-guide.ts";

/** The guides layer's state. */
export interface ChartGuidesState {
    readonly count: number;
}

export interface ChartGuidesProps extends PrimitiveProps {
    /** only the guides of this kind (`"ring"`, `"spoke"`, ...) */
    kind?: string | undefined;
}

export interface ChartGuidesSlots extends RenderSlot<ChartGuidesState> {
    /** called per guide (`<Chart.Guide :guide="guide" />`); its labels are the app's */
    default?: SlotFunction<{ guide: Guide }>;
}

const NAMES: ScopeNames = ["guide"];
const defaultGuide = (scope: { guide: Guide }) =>
    h(ChartGuide, { guide: scope.guide });

/** `Chart.Guides`: a `g` with one `Chart.Guide` (or the app's slot) per guide of the layout. */
export const ChartGuides: ChartComponent<ChartGuidesProps, ChartGuidesSlots> =
    definePrimitive<ChartGuidesProps, ChartGuidesSlots>(
        "Guides",
        ["kind", "as"],
        (props, { attrs, slots }) => {
            const current = useChartLayout();
            const gesture = useChartGesture();
            // as `Chart.Marks`: during a gesture the guides drawn at rest follow one transform
            let atRest: LayoutView | undefined;
            const drawn = computed(() => {
                const { zooming, panning, pressing } = gesture.value;
                const step = layoutStep(
                    atRest,
                    current.value,
                    zooming || panning || pressing,
                );
                if (!step) atRest = current.value;
                return { step, layout: step ? atRest : current.value };
            });
            const guides = computed(() =>
                (drawn.value.layout?.guides ?? []).filter(
                    (guide) =>
                        props.kind === undefined || guide.kind === props.kind,
                ),
            );
            const render = memoSlot(slots);
            return () => {
                const { step } = drawn.value;
                const call = render() ?? defaultGuide;
                return renderElement({
                    tag: "g",
                    as: props.as,
                    attrs,
                    render: slots.render,
                    state: { count: guides.value.length },
                    props: {
                        ...dataAttributes({ "charts-part": "guides" }),
                        ...(step
                            ? {
                                  transform: `matrix(${step.x.k} 0 0 ${step.y.k} ${step.x.t} ${step.y.t})`,
                              }
                            : {}),
                    },
                    children: () =>
                        guides.value.map((guide) =>
                            h(MemoCall, {
                                key: `${guide.kind}\u0000${guide.index}\u0000${guide.seriesId ?? ""}`,
                                render: call,
                                names: NAMES,
                                a: guide,
                            }),
                        ),
                });
            };
        },
    );
