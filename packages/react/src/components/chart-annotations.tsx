import type {
    AnnotationKind,
    AnnotationView,
    ChartTypes,
} from "@fragiola/charts";
import * as React from "react";
import { useEngineValue } from "../hooks/internal.ts";
import { MemoCall } from "../utils/memo-call.tsx";
import {
    dataAttributes,
    type SvgPartProps,
    useRenderElement,
} from "../utils/use-render.ts";
import { ChartAnnotation } from "./chart-annotation.tsx";

/** The annotations layer's state. */
export interface ChartAnnotationsState {
    /** how many annotations it draws */
    readonly count: number;
}

export type ChartAnnotationsProps<T extends ChartTypes = ChartTypes> =
    SvgPartProps<ChartAnnotationsState, SVGGElement> & {
        /** only the annotations of this kind (`"line"`, `"band"`, `"point"`) */
        kind?: AnnotationKind;
        /**
         * called per annotation (default: a bare `Chart.Annotation`): its shape and the app's
         * label. Pass a stable function (declared at module level, or `useCallback`)
         */
        children?: (annotation: AnnotationView<T>) => React.ReactNode;
    };

const defaultAnnotation = (annotation: AnnotationView) => (
    <ChartAnnotation annotation={annotation} />
);

/**
 * `Chart.Annotations`: a `g` with one `Chart.Annotation` (or the app's children) per annotation
 * of the document, in its order, placed by the core from the axes (a zoom or a pan places them
 * again). Over or under the series by where it is in the plot; two of them with `kind` put bands
 * under the marks and lines over them.
 */
export function ChartAnnotations<T extends ChartTypes = ChartTypes>(
    props: ChartAnnotationsProps<T>,
): React.ReactElement {
    const { kind, children, ...rest } = props;
    const all = useEngineValue(
        ["view"],
        (engine) => engine.get("view").annotations,
    );
    const annotations = React.useMemo(
        () =>
            kind === undefined
                ? all
                : all.filter((annotation) => annotation.kind === kind),
        [all, kind],
    );
    const render = (children ?? defaultAnnotation) as (
        annotation: AnnotationView,
    ) => React.ReactNode;
    return useRenderElement("g", rest, {
        state: { count: annotations.length },
        props: {
            ...dataAttributes({ "charts-part": "annotations" }),
            children: annotations.map((annotation) => (
                <MemoCall
                    key={annotation.annotationId}
                    render={render}
                    args={[annotation]}
                />
            )),
        },
    });
}
