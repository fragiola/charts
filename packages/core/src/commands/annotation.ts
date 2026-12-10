import type { Annotation, ChartState } from "../model/chart-types.ts";
import { deepFreeze } from "../model/load-document.ts";
import { chartIssues } from "../model/validate-chart.ts";
import { annotationSchema } from "../schema/chart-schema.ts";
import {
    type Applied,
    applied,
    defineCommand,
    type Failure,
    fail,
} from "./define-command.ts";

/** The state with these annotations (none: the field is absent, as in a document without). */
function withAnnotations(
    state: ChartState,
    annotations: readonly Annotation[],
): ChartState {
    const { annotations: _, ...rest } = state;
    return Object.freeze(
        annotations.length > 0
            ? { ...rest, annotations: Object.freeze(annotations) }
            : rest,
    );
}

/**
 * Applied when the chart is still valid with the annotation at `index`, else its first issue: an
 * axis or a series it names that the chart does not have is `not_found`, anything else
 * `refused`; the path is into the payload's `annotation`.
 */
function appliedIfValid(
    value: Annotation,
    state: ChartState,
    index: number,
): Applied<Annotation> | Failure {
    const issues = chartIssues(state);
    const [first] = issues;
    if (!first) return applied(value, state);
    const prefix = `/annotations/${index}`;
    const field =
        first.path === prefix || first.path.startsWith(`${prefix}/`)
            ? `/annotation${first.path.slice(prefix.length)}`
            : undefined;
    return fail(
        first.message.startsWith("names no") ? "not_found" : "refused",
        `${first.path} ${first.message}`,
        field,
        issues,
    );
}

export const annotationAdd = defineCommand({
    name: "annotation.add",
    description:
        'Add an annotation to the chart: a reference line (`kind: "line"`, a `value` on the axis `axisId`: a target, a threshold, an event), a band (`kind: "band"` with one range on one axis, across the plot) or a region (a range on an x axis and one on a y axis), or a point note (`kind: "point"` with `values` by axis id, one on an x and one on a y axis, or `at` a point of a series). Its `id` names it: the app draws its label and chooses its look from it. `extent: true` makes its values count in their axes\' extents; `index` places it among the annotations (default: last, drawn over the others).',
    payloadSchema: {
        type: "object",
        properties: {
            annotation: annotationSchema,
            index: {
                type: "integer",
                minimum: 0,
                description:
                    "where it goes among the annotations, from 0 (default: last)",
            },
        },
        required: ["annotation"],
        additionalProperties: false,
    },
    resultSchema: annotationSchema,
    reduce: (state, payload) => {
        const list = state.annotations ?? [];
        const annotation = deepFreeze(
            structuredClone(payload.annotation),
        ) as Annotation;
        if (list.some((entry) => entry.id === annotation.id)) {
            return fail(
                "refused",
                `An annotation "${annotation.id}" exists`,
                "/annotation/id",
            );
        }
        const at = Math.min(payload.index ?? list.length, list.length);
        const annotations = [...list];
        annotations.splice(at, 0, annotation);
        return appliedIfValid(
            annotation,
            withAnnotations(state, annotations),
            at,
        );
    },
});

export const annotationSet = defineCommand({
    name: "annotation.set",
    description:
        "Replace an annotation by its id: the payload's `annotation` takes the place of the one with the same `id` (its kind, axes and values may all change). Refused when it names an axis or a series the chart does not have.",
    payloadSchema: {
        type: "object",
        properties: { annotation: annotationSchema },
        required: ["annotation"],
        additionalProperties: false,
    },
    resultSchema: annotationSchema,
    reduce: (state, payload) => {
        const list = state.annotations ?? [];
        const { id } = payload.annotation;
        const index = list.findIndex((entry) => entry.id === id);
        const current = list[index];
        if (!current) {
            return fail("not_found", `No annotation "${id}"`, "/annotation/id");
        }
        if (JSON.stringify(current) === JSON.stringify(payload.annotation)) {
            return applied(current, state);
        }
        const annotation = deepFreeze(
            structuredClone(payload.annotation),
        ) as Annotation;
        return appliedIfValid(
            annotation,
            withAnnotations(
                state,
                list.map((entry, i) => (i === index ? annotation : entry)),
            ),
            index,
        );
    },
});

export const annotationRemove = defineCommand({
    name: "annotation.remove",
    description: "Remove an annotation by its id.",
    payloadSchema: {
        type: "object",
        properties: { annotationId: { type: "string", minLength: 1 } },
        required: ["annotationId"],
        additionalProperties: false,
    },
    resultSchema: {
        type: "object",
        properties: { annotationId: { type: "string" } },
        required: ["annotationId"],
        additionalProperties: false,
    },
    reduce: (state, payload) => {
        const { annotationId } = payload;
        const list = state.annotations ?? [];
        if (!list.some((entry) => entry.id === annotationId)) {
            return fail(
                "not_found",
                `No annotation "${annotationId}"`,
                "/annotationId",
            );
        }
        return applied(
            { annotationId },
            withAnnotations(
                state,
                list.filter((entry) => entry.id !== annotationId),
            ),
        );
    },
});

/** The state without the annotations placed at a point of `seriesId` (it is being removed). */
export function withoutAnnotationsOn(
    state: ChartState,
    seriesId: string,
): ChartState {
    const list = state.annotations;
    if (
        !list?.some((entry) => "at" in entry && entry.at.seriesId === seriesId)
    ) {
        return state;
    }
    return withAnnotations(
        state,
        list.filter(
            (entry) => !("at" in entry && entry.at.seriesId === seriesId),
        ),
    );
}
