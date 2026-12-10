import type { ChartState, SeriesDescriptor } from "../model/chart-types.ts";
import { deepFreeze, seriesOf } from "../model/load-document.ts";
import { withFocus, withoutFocusOn } from "../navigation/chart-focus.ts";
import {
    seriesDescriptorSchema,
    seriesKindSchema,
    seriesOptionSchemas,
    seriesSchema,
} from "../schema/chart-schema.ts";
import { nullable } from "../schema/nullable.ts";
import { withoutAnnotationsOn } from "./annotation.ts";
import {
    applied,
    appliedIfValid,
    defineCommand,
    type Failure,
    fail,
    nextState,
} from "./define-command.ts";

const payloadSchema = {
    type: "object",
    properties: { seriesId: { type: "string", minLength: 1 } },
    required: ["seriesId"],
    additionalProperties: false,
} as const;

const resultSchema = {
    type: "object",
    properties: {
        seriesId: { type: "string" },
        hidden: { type: "boolean" },
    },
    required: ["seriesId", "hidden"],
    additionalProperties: false,
} as const;

/** Sets a series' hidden flag; hiding the focused point's series blurs it. */
function setHidden(
    state: ChartState,
    seriesId: string,
    hidden: boolean | "toggle",
) {
    const index = state.series.findIndex((entry) => entry.id === seriesId);
    const current = state.series[index];
    if (!current) {
        return fail("not_found", `No series "${seriesId}"`, "/seriesId");
    }
    const next = hidden === "toggle" ? !current.hidden : hidden;
    if (next === current.hidden) {
        return applied({ seriesId, hidden: next }, state);
    }
    const series = state.series.map((entry, i) =>
        i === index ? Object.freeze({ ...entry, hidden: next }) : entry,
    );
    return applied(
        { seriesId, hidden: next },
        nextState(next ? withoutFocusOn(state, seriesId) : state, {
            series: Object.freeze(series),
        }),
    );
}

export const seriesHide = defineCommand({
    name: "series.hide",
    description:
        "Hide a series: it is no longer drawn, hit-tested or focusable (its data and its selection are kept). A focus on it or on one of its points goes back to the chart.",
    payloadSchema,
    resultSchema,
    reduce: (state, payload) => setHidden(state, payload.seriesId, true),
});

export const seriesShow = defineCommand({
    name: "series.show",
    description: "Show a hidden series again.",
    payloadSchema,
    resultSchema,
    reduce: (state, payload) => setHidden(state, payload.seriesId, false),
});

export const seriesToggle = defineCommand({
    name: "series.toggle",
    description:
        "Hide a visible series or show a hidden one (a legend item's action).",
    payloadSchema,
    resultSchema,
    reduce: (state, payload) => setHidden(state, payload.seriesId, "toggle"),
});

export const seriesFocus = defineCommand({
    name: "series.focus",
    description:
        "Focus a series: the keyboard's focus goes to the series level, on that series (the engine emits a series announcement record). A hidden series cannot be focused. To move from it, use the focus.* commands (focus.in for its points).",
    payloadSchema,
    resultSchema: {
        type: "object",
        properties: { seriesId: { type: "string" } },
        required: ["seriesId"],
        additionalProperties: false,
    },
    reduce: (state, payload) => {
        const { seriesId } = payload;
        const series = state.series.find((entry) => entry.id === seriesId);
        if (!series) {
            return fail("not_found", `No series "${seriesId}"`, "/seriesId");
        }
        if (series.hidden) {
            return fail(
                "refused",
                `Series "${seriesId}" is hidden`,
                "/seriesId",
            );
        }
        return applied(
            { seriesId },
            withFocus(state, { level: "series", seriesId }),
        );
    },
});

/** The first axis a series names that the chart does not have. */
function missingAxis(
    state: ChartState,
    payload: { readonly xAxisId?: string; readonly yAxisId?: string },
): Failure | undefined {
    for (const field of ["xAxisId", "yAxisId"] as const) {
        const axisId = payload[field];
        if (
            axisId !== undefined &&
            !state.axes.some((axis) => axis.id === axisId)
        ) {
            return fail("not_found", `No axis "${axisId}"`, `/${field}`);
        }
    }
    return undefined;
}

export const seriesAdd = defineCommand({
    name: "series.add",
    description:
        'Add a series: its `kind` ("line", "area", "scatter", "bar" or "rule": a segment per point, from its base to its value) and the x and y axes it is drawn on (`xAxisId`, `yAxisId`: add them first with `axis.add`), with any of its options (stack, curve, connectGaps, orientation, sizeRange, hidden). Leave `id` out to get one; `index` places it among the series (0 is first and drawn first; default: last). The series\' values are not part of the command: the app puts them in its data store under the series id.',
    payloadSchema: {
        ...seriesSchema,
        properties: {
            ...seriesSchema.properties,
            index: {
                type: "integer",
                minimum: 0,
                description:
                    "where the series goes among the series, from 0 (default: last)",
            },
        },
    },
    resultSchema: seriesDescriptorSchema,
    reduce: (state, payload, context) => {
        const { index, ...entry } = payload;
        if (state.series.some((series) => series.id === entry.id)) {
            return fail("refused", `A series "${entry.id}" exists`, "/id");
        }
        const missing = missingAxis(state, entry);
        if (missing) return missing;
        const id = entry.id ?? context.createId("series", state);
        if (id === undefined) {
            return fail("refused", "createId gave no id that is not taken");
        }
        const added = deepFreeze(seriesOf(entry, id));
        const at = Math.min(index ?? state.series.length, state.series.length);
        const series = [...state.series];
        series.splice(at, 0, added);
        return appliedIfValid(
            added,
            nextState(state, { series: Object.freeze(series) }),
            `/series/${at}`,
        );
    },
});

export const seriesSet = defineCommand({
    name: "series.set",
    description:
        "Change a series: its kind (a line into bars), the axes it is drawn on, or its options (stack, curve, connectGaps, orientation, sizeRange). A field left out stays as it is; null removes an option, so the series goes back to its default. Its id, its place among the series (`series.move`) and whether it is hidden (`series.hide`, `series.show`) are not changed here. Refused when the chart would no longer be valid (an x axis given as its y axis, a stack on a log axis).",
    payloadSchema: {
        type: "object",
        properties: {
            seriesId: { type: "string", minLength: 1 },
            kind: seriesKindSchema,
            xAxisId: { type: "string", minLength: 1 },
            yAxisId: { type: "string", minLength: 1 },
            ...nullable(seriesOptionSchemas),
        },
        required: ["seriesId"],
        additionalProperties: false,
    },
    resultSchema: seriesDescriptorSchema,
    reduce: (state, payload) => {
        const { seriesId, ...patch } = payload;
        const index = state.series.findIndex((entry) => entry.id === seriesId);
        const current = state.series[index];
        if (!current) {
            return fail("not_found", `No series "${seriesId}"`, "/seriesId");
        }
        const missing = missingAxis(state, patch);
        if (missing) return missing;
        const next: { [key: string]: unknown } = { ...current };
        for (const [key, value] of Object.entries(patch)) {
            if (value === null) delete next[key];
            else if (value !== undefined) next[key] = value;
        }
        if (JSON.stringify(next) === JSON.stringify(current)) {
            return applied(current, state);
        }
        const series = deepFreeze(next) as unknown as SeriesDescriptor;
        return appliedIfValid(
            series,
            nextState(state, {
                series: Object.freeze(
                    state.series.map((entry, i) =>
                        i === index ? series : entry,
                    ),
                ),
            }),
            `/series/${index}`,
        );
    },
});

export const seriesMove = defineCommand({
    name: "series.move",
    description:
        "Move a series to a place among the series, from 0. The order is the drawing order (a later series is drawn over an earlier one), the order of a stack's layers, of the legend, and of the keyboard's up and down; the series' colour follows it too, since themes colour series by place. An index past the end means last.",
    payloadSchema: {
        type: "object",
        properties: {
            seriesId: { type: "string", minLength: 1 },
            index: { type: "integer", minimum: 0 },
        },
        required: ["seriesId", "index"],
        additionalProperties: false,
    },
    resultSchema: {
        type: "object",
        properties: {
            seriesId: { type: "string" },
            index: { type: "integer" },
        },
        required: ["seriesId", "index"],
        additionalProperties: false,
    },
    reduce: (state, payload) => {
        const { seriesId } = payload;
        const from = state.series.findIndex((entry) => entry.id === seriesId);
        const moved = state.series[from];
        if (!moved) {
            return fail("not_found", `No series "${seriesId}"`, "/seriesId");
        }
        const index = Math.min(payload.index, state.series.length - 1);
        if (index === from) return applied({ seriesId, index }, state);
        const series = [...state.series];
        series.splice(from, 1);
        series.splice(index, 0, moved);
        return applied(
            { seriesId, index },
            nextState(state, { series: Object.freeze(series) }),
        );
    },
});

export const seriesRemove = defineCommand({
    name: "series.remove",
    description:
        "Remove a series from the chart, with its selected points, the point notes placed at its points (`at`) and the focus on it or on one of its points. Its values stay in the app's data store until the app deletes them. To take a series out of view and keep it, use `series.hide`.",
    payloadSchema,
    resultSchema: {
        type: "object",
        properties: { seriesId: { type: "string" } },
        required: ["seriesId"],
        additionalProperties: false,
    },
    reduce: (state, payload) => {
        const { seriesId } = payload;
        if (!state.series.some((entry) => entry.id === seriesId)) {
            return fail("not_found", `No series "${seriesId}"`, "/seriesId");
        }
        const selection = state.selection.filter(
            (point) => point.seriesId !== seriesId,
        );
        return applied(
            { seriesId },
            nextState(
                withoutAnnotationsOn(withoutFocusOn(state, seriesId), seriesId),
                {
                    series: Object.freeze(
                        state.series.filter((entry) => entry.id !== seriesId),
                    ),
                    ...(selection.length !== state.selection.length
                        ? { selection: Object.freeze(selection) }
                        : {}),
                },
            ),
        );
    },
});
