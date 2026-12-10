import type {
    AnnotationKind,
    AnnotationView,
    ChartTypes,
} from "@fragiola/charts";
import { computed, h } from "vue";
import { useEngineValue } from "../composables/internal.ts";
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
import { ChartAnnotation } from "./chart-annotation.ts";

/** The annotations layer's state. */
export interface ChartAnnotationsState {
    /** how many annotations it draws */
    readonly count: number;
}

export interface ChartAnnotationsProps extends PrimitiveProps {
    /** only the annotations of this kind (`"line"`, `"band"`, `"point"`) */
    kind?: AnnotationKind | undefined;
}

export interface ChartAnnotationsSlots<T extends ChartTypes = ChartTypes>
    extends RenderSlot<ChartAnnotationsState> {
    /**
     * called per annotation (`<Chart.Annotation :annotation="annotation" />`): its shape and the
     * app's label; without it, a bare `Chart.Annotation`
     */
    default?: SlotFunction<{ annotation: AnnotationView<T> }>;
}

const NAMES: ScopeNames = ["annotation"];
const defaultAnnotation = (scope: { annotation: AnnotationView }) =>
    h(ChartAnnotation, { annotation: scope.annotation });

/**
 * `Chart.Annotations`: a `g` with one `Chart.Annotation` (or the app's slot) per annotation of the
 * document, in its order, placed by the core from the axes (a zoom or a pan places them again).
 * Over or under the series by where it is in the plot; two of them with `kind` put bands under
 * the marks and lines over them.
 */
export const ChartAnnotations: ChartComponent<
    ChartAnnotationsProps,
    ChartAnnotationsSlots
> = definePrimitive<ChartAnnotationsProps, ChartAnnotationsSlots>(
    "Annotations",
    ["kind", "as"],
    (props, { attrs, slots }) => {
        const all = useEngineValue(
            ["view"],
            (engine) => engine.get("view").annotations,
        );
        const annotations = computed(() =>
            props.kind === undefined
                ? all.value
                : all.value.filter(
                      (annotation) => annotation.kind === props.kind,
                  ),
        );
        const render = memoSlot(slots);
        return () => {
            const call = render() ?? defaultAnnotation;
            return renderElement({
                tag: "g",
                as: props.as,
                attrs,
                render: slots.render,
                state: { count: annotations.value.length },
                props: dataAttributes({ "charts-part": "annotations" }),
                children: () =>
                    annotations.value.map((annotation) =>
                        h(MemoCall, {
                            key: annotation.annotationId,
                            render: call,
                            names: NAMES,
                            a: annotation,
                        }),
                    ),
            });
        };
    },
);
