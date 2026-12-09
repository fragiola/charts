import type { ChartState, PointRef } from "../model/chart-types.ts";
import { pointRefSchema } from "../schema/chart-schema.ts";
import {
    applied,
    defineCommand,
    type Failure,
    fail,
    nextState,
} from "./define-command.ts";

const payloadSchema = {
    type: "object",
    properties: { points: { type: "array", items: pointRefSchema } },
    required: ["points"],
    additionalProperties: false,
} as const;

const resultSchema = payloadSchema;

/** The first point a selection may not hold: an unknown series (not found) or a hidden one. */
function refusal(
    state: ChartState,
    points: readonly PointRef[],
): Failure | undefined {
    for (let i = 0; i < points.length; i++) {
        const point = points[i] as PointRef;
        const series = state.series.find(
            (entry) => entry.id === point.seriesId,
        );
        if (!series) {
            return fail(
                "not_found",
                `No series "${point.seriesId}"`,
                `/points/${i}/seriesId`,
            );
        }
        if (series.hidden) {
            return fail(
                "refused",
                `Series "${point.seriesId}" is hidden`,
                `/points/${i}/seriesId`,
            );
        }
    }
    return undefined;
}

const keyOf = (point: PointRef) => `${point.seriesId}\u0000${point.index}`;

/** Points without repeats, in order of first appearance, frozen. */
function unique(points: readonly PointRef[]): readonly PointRef[] {
    const seen = new Set<string>();
    const result: PointRef[] = [];
    for (const point of points) {
        const key = keyOf(point);
        if (!seen.has(key)) {
            seen.add(key);
            result.push(
                Object.freeze({ seriesId: point.seriesId, index: point.index }),
            );
        }
    }
    return Object.freeze(result);
}

export const selectionSet = defineCommand({
    name: "selection.set",
    description:
        "Replace the selection with these points (series id and index in the series' data). Points of hidden series are refused.",
    payloadSchema,
    resultSchema,
    reduce: (state, payload) => {
        const refused = refusal(state, payload.points);
        if (refused) return refused;
        const points = unique(payload.points);
        return applied({ points }, nextState(state, { selection: points }));
    },
});

export const selectionAdd = defineCommand({
    name: "selection.add",
    description:
        "Add points to the selection (points already selected stay once).",
    payloadSchema,
    resultSchema,
    reduce: (state, payload) => {
        const refused = refusal(state, payload.points);
        if (refused) return refused;
        const points = unique([...state.selection, ...payload.points]);
        return applied({ points }, nextState(state, { selection: points }));
    },
});

export const selectionRemove = defineCommand({
    name: "selection.remove",
    description:
        "Remove points from the selection; a point that is not selected is ignored, and a hidden series is accepted. A series the chart does not have is not_found.",
    payloadSchema,
    resultSchema,
    reduce: (state, payload) => {
        for (let i = 0; i < payload.points.length; i++) {
            const point = payload.points[i] as PointRef;
            if (!state.series.some((entry) => entry.id === point.seriesId)) {
                return fail(
                    "not_found",
                    `No series "${point.seriesId}"`,
                    `/points/${i}/seriesId`,
                );
            }
        }
        const removed = new Set(payload.points.map(keyOf));
        const kept = state.selection.filter(
            (point) => !removed.has(keyOf(point)),
        );
        if (kept.length === state.selection.length) {
            return applied({ points: state.selection }, state);
        }
        const points = Object.freeze(kept);
        return applied({ points }, nextState(state, { selection: points }));
    },
});

export const selectionToggle = defineCommand({
    name: "selection.toggle",
    description:
        "Toggle points: each selected one leaves the selection, each other one joins it at the end (a point given twice is toggled once). Points of hidden series are refused.",
    payloadSchema,
    resultSchema,
    reduce: (state, payload) => {
        const refused = refusal(state, payload.points);
        if (refused) return refused;
        const toggled = unique(payload.points);
        if (toggled.length === 0) {
            return applied({ points: state.selection }, state);
        }
        const selected = new Set(state.selection.map(keyOf));
        const flipped = new Set(toggled.map(keyOf));
        const points = Object.freeze([
            ...state.selection.filter((point) => !flipped.has(keyOf(point))),
            ...toggled.filter((point) => !selected.has(keyOf(point))),
        ]);
        return applied({ points }, nextState(state, { selection: points }));
    },
});

export const selectionClear = defineCommand({
    name: "selection.clear",
    description: "Select nothing.",
    payloadSchema: { type: "object", additionalProperties: false },
    resultSchema,
    reduce: (state) => {
        const points: readonly PointRef[] = Object.freeze([]);
        return applied(
            { points },
            state.selection.length === 0
                ? state
                : nextState(state, { selection: points }),
        );
    },
});
