import type { AxisDescriptor, ChartState } from "../model/chart-types.ts";
import { deepFreeze } from "../model/load-document.ts";
import {
    axisDescriptorSchema,
    axisOptionSchemas,
    axisScaleSchema,
    axisSchema,
} from "../schema/chart-schema.ts";
import { nullable } from "../schema/nullable.ts";
import {
    applied,
    appliedIfValid,
    defineCommand,
    fail,
    nextState,
} from "./define-command.ts";
import { refitAxis } from "./viewport.ts";

/** The state without an axis' zoom, follow flag and brush range (its units changed, or it left). */
export function withoutAxisView(state: ChartState, axisId: string): ChartState {
    const { follow, ...rest } = state;
    const { [axisId]: _zoom, ...viewport } = state.viewport;
    const following = follow?.filter((id) => id !== axisId) ?? [];
    const ranges = state.brush?.ranges.filter(
        (range) => range.axisId !== axisId,
    );
    return Object.freeze({
        ...rest,
        viewport:
            axisId in state.viewport ? Object.freeze(viewport) : state.viewport,
        ...(following.length > 0
            ? {
                  follow:
                      following.length === follow?.length
                          ? follow
                          : Object.freeze(following),
              }
            : {}),
        brush:
            !state.brush || ranges?.length === state.brush.ranges.length
                ? state.brush
                : ranges?.length
                  ? Object.freeze({ ranges: Object.freeze(ranges) })
                  : null,
    });
}

export const axisAdd = defineCommand({
    name: "axis.add",
    description:
        'Add an axis: its `dimension` ("x" or "y") and its `scale` ("linear", "time" for instants in epoch ms, "band" for categories, "log"), with any of its options. Leave `id` out to get one. Add the axes first, then the series that use them (`series.add`); the values themselves go in the app\'s data store, never in a command.',
    payloadSchema: axisSchema,
    resultSchema: axisDescriptorSchema,
    reduce: (state, payload, context) => {
        if (state.axes.some((axis) => axis.id === payload.id)) {
            return fail("refused", `An axis "${payload.id}" exists`, "/id");
        }
        const id = payload.id ?? context.createId("axis", state);
        if (id === undefined) {
            return fail("refused", "createId gave no id that is not taken");
        }
        const { id: _given, ...rest } = structuredClone(payload);
        const axis: AxisDescriptor = deepFreeze({ id, ...rest });
        return appliedIfValid(
            axis,
            nextState(state, { axes: Object.freeze([...state.axes, axis]) }),
            `/axes/${state.axes.length}`,
        );
    },
});

export const axisSet = defineCommand({
    name: "axis.set",
    description:
        "Change an axis: its scale or any of its options (extent, nice, reversed, tick count, categories, bar mode, band paddings, stack offset and order, time zone, first day of the week, bar interval, aligned ticks, minimum span). A field left out stays as it is; null removes an optional one, so the axis goes back to its default (`extent: null`: the data's extent again). The axis' dimension and id cannot change. Changing the scale resets the axis' zoom and removes its brush range, whose values were in the old scale's units; a new extent, categories or minimum span keep the zoom inside the axis' rules at once (moved inside the extent, widened to the minimum span, reset when it covers the whole extent). Refused when the chart would no longer be valid (a stacked series on a log axis, an extent that is not ascending, a bar interval on an axis that is not a time axis, ticks aligned on a missing axis, across dimensions or in a loop).",
    payloadSchema: {
        type: "object",
        properties: {
            axisId: { type: "string", minLength: 1 },
            scale: axisScaleSchema,
            ...nullable(axisOptionSchemas),
        },
        required: ["axisId"],
        additionalProperties: false,
    },
    resultSchema: axisDescriptorSchema,
    reduce: (state, payload, context) => {
        const { axisId, ...patch } = payload;
        const index = state.axes.findIndex((axis) => axis.id === axisId);
        const current = state.axes[index];
        if (!current) {
            return fail("not_found", `No axis "${axisId}"`, "/axisId");
        }
        const next: { [key: string]: unknown } = { ...current };
        for (const [key, value] of Object.entries(patch)) {
            if (value === null) delete next[key];
            else if (value !== undefined) next[key] = structuredClone(value);
        }
        if (JSON.stringify(next) === JSON.stringify(current)) {
            return applied(current, state);
        }
        const axis = deepFreeze(next) as unknown as AxisDescriptor;
        const edited = nextState(state, {
            axes: Object.freeze(
                state.axes.map((entry, i) => (i === index ? axis : entry)),
            ),
        });
        if (axis.scale !== current.scale) {
            return appliedIfValid(
                axis,
                withoutAxisView(edited, axisId),
                `/axes/${index}`,
            );
        }
        const outcome = appliedIfValid(axis, edited, `/axes/${index}`);
        // a smaller extent, fewer categories or a wider minimum span hold the zoom at once
        return outcome.ok
            ? applied(axis, refitAxis(outcome.state, axisId, context))
            : outcome;
    },
});

export const axisRemove = defineCommand({
    name: "axis.remove",
    description:
        "Remove an axis no series or annotation uses, with its zoom and its brush range. Refused while a series is drawn on it (move the series to another axis with `series.set`, or remove it first), an annotation is placed on it (`annotation.set` or `annotation.remove` first) or another axis aligns its ticks on it (`axis.set` with `alignTicks: null` first).",
    payloadSchema: {
        type: "object",
        properties: { axisId: { type: "string", minLength: 1 } },
        required: ["axisId"],
        additionalProperties: false,
    },
    resultSchema: {
        type: "object",
        properties: { axisId: { type: "string" } },
        required: ["axisId"],
        additionalProperties: false,
    },
    reduce: (state, payload) => {
        const { axisId } = payload;
        if (!state.axes.some((axis) => axis.id === axisId)) {
            return fail("not_found", `No axis "${axisId}"`, "/axisId");
        }
        const user = state.series.find(
            (series) => series.xAxisId === axisId || series.yAxisId === axisId,
        );
        if (user) {
            return fail(
                "refused",
                `Series "${user.id}" is drawn on axis "${axisId}"`,
                "/axisId",
            );
        }
        const annotation = state.annotations?.find(
            (entry) =>
                ("axisId" in entry && entry.axisId === axisId) ||
                ("ranges" in entry &&
                    entry.ranges.some((range) => range.axisId === axisId)) ||
                ("values" in entry && Object.hasOwn(entry.values, axisId)),
        );
        if (annotation) {
            return fail(
                "refused",
                `Annotation "${annotation.id}" is placed on axis "${axisId}"`,
                "/axisId",
            );
        }
        const aligned = state.axes.find((axis) => axis.alignTicks === axisId);
        if (aligned) {
            return fail(
                "refused",
                `Axis "${aligned.id}" aligns its ticks on axis "${axisId}"`,
                "/axisId",
            );
        }
        return applied(
            { axisId },
            withoutAxisView(
                nextState(state, {
                    axes: Object.freeze(
                        state.axes.filter((axis) => axis.id !== axisId),
                    ),
                }),
                axisId,
            ),
        );
    },
});
