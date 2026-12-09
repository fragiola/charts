import type {
    AxisDescriptor,
    ChartState,
    Viewport,
} from "../model/chart-types.ts";
import type { Range } from "../scale/range.ts";
import { axisRangeSchema, rangeSchema } from "../schema/chart-schema.ts";
import type { ViewportResult } from "./command-types.ts";
import {
    applied,
    defineCommand,
    fail,
    type ReduceContext,
} from "./define-command.ts";

/**
 * A zoom by a factor or a pan that ends within this share of its span from the extent's end is
 * at the end: a wheel zoom a pixel away from the plot's edge keeps a live chart following.
 */
const FOLLOW_REACH = 5e-4;

/** Below this share of the extent, a zoom is refused unless the axis sets its own `minSpan`. */
const DEFAULT_MIN_SPAN_SHARE = 1e-6;

const resultSchema = {
    type: "object",
    properties: {
        axisId: { type: "string" },
        domain: { oneOf: [rangeSchema, { type: "null" }] },
    },
    required: ["axisId", "domain"],
    additionalProperties: false,
} as const;

/**
 * An axis' whole domain: a band axis' is its bands (`[0, count]`, in band places), another's its
 * extent or its data's.
 */
function wholeDomain(
    state: ChartState,
    axisId: string,
    context: ReduceContext,
): Range | undefined {
    const axis = state.axes.find((entry) => entry.id === axisId);
    if (axis?.scale === "band") {
        return [0, Math.max(1, axis.categories?.length ?? 0)];
    }
    return context.extentOf(axisId, state);
}

/** The narrowest domain an axis takes: its `minSpan`, else one band, else a share of its extent. */
function minSpanOf(axis: AxisDescriptor, extentSpan: number | undefined) {
    return (
        axis.minSpan ??
        (axis.scale === "band"
            ? 1
            : extentSpan !== undefined
              ? extentSpan * DEFAULT_MIN_SPAN_SHARE
              : 0)
    );
}

/** The state with a viewport, and an axis in or out of the axes that follow their extent's end. */
function withViewport(
    state: ChartState,
    viewport: Viewport,
    axisId: string | undefined,
    following: boolean,
): ChartState {
    const { follow: current = [], ...rest } = state;
    const follow =
        axisId === undefined
            ? []
            : current.includes(axisId) === following
              ? current
              : following
                ? [...current, axisId]
                : current.filter((id) => id !== axisId);
    return Object.freeze({
        ...rest,
        viewport,
        ...(follow.length > 0
            ? { follow: follow === current ? current : Object.freeze(follow) }
            : {}),
    });
}

/**
 * Applies a requested domain to an axis under its rules: at least its minimum span (a band
 * axis: one band), kept inside its extent (shifted in when it overlaps an end; the whole extent
 * means "not zoomed"), and never reaching zero on a log axis. A domain that moved follows its
 * extent's end from then on when it reaches it (a step that ends a hair short of it is brought
 * to it), and stops when it leaves it (`follow` says so
 * instead, when given).
 */
function applyDomain(
    state: ChartState,
    axisId: string,
    requested: Range,
    context: ReduceContext,
    follow?: boolean,
    /** the request is a step from where the axis was (a pan, a zoom by a factor) */
    relative = false,
) {
    const axis = state.axes.find((entry) => entry.id === axisId);
    if (!axis) {
        return fail("not_found", `No axis "${axisId}"`, "/axisId");
    }
    let [start, end] = requested;
    if (!(start < end)) {
        return fail(
            "refused",
            "The domain must be ascending and not empty",
            "/domain",
        );
    }
    const extent = wholeDomain(state, axisId, context);
    const extentSpan = extent ? extent[1] - extent[0] : undefined;
    const minSpan = minSpanOf(axis, extentSpan);
    if (end - start < minSpan) {
        return fail(
            "refused",
            `The span is below the axis' minimum (${minSpan})`,
            "/domain",
        );
    }
    let domain: Range | null = [start, end];
    if (extent && extentSpan !== undefined) {
        if (end - start >= extentSpan) {
            domain = null;
        } else {
            if (start < extent[0]) {
                end += extent[0] - start;
                start = extent[0];
            }
            if (end > extent[1]) {
                start -= end - extent[1];
                end = extent[1];
            }
            const short = extent[1] - end;
            if (
                relative &&
                short > 0 &&
                short <= (end - start) * FOLLOW_REACH
            ) {
                start += short;
                end = extent[1];
            }
            domain = [start, end];
        }
    }
    if (domain && axis.scale === "log" && domain[0] <= 0 && domain[1] >= 0) {
        return fail(
            "refused",
            "A log axis' domain cannot reach zero",
            "/domain",
        );
    }
    const current = state.viewport[axisId];
    const viewport = { ...state.viewport };
    const moved =
        !domain ||
        !current ||
        current[0] !== domain[0] ||
        current[1] !== domain[1];
    if (domain) {
        viewport[axisId] = moved ? Object.freeze(domain) : (current as Range);
    } else {
        delete viewport[axisId];
    }
    const following =
        domain !== null &&
        (follow ??
            (moved
                ? extent !== undefined && domain[1] >= extent[1]
                : (state.follow?.includes(axisId) ?? false)));
    const result = { axisId, domain: viewport[axisId] ?? null, following };
    return applied(
        result,
        withViewport(state, Object.freeze(viewport), axisId, following),
    );
}

/**
 * An axis' zoom under its rules again, once its extent, categories or minimum span changed: at
 * least its minimum span (widened around its middle), inside its extent (the whole extent: not
 * zoomed), at the extent's end while it follows. A zoom the rules cannot hold any more (a log
 * domain that would reach zero) is reset.
 */
export function refitAxis(
    state: ChartState,
    axisId: string,
    context: ReduceContext,
): ChartState {
    const current = state.viewport[axisId];
    const axis = state.axes.find((entry) => entry.id === axisId);
    if (!current || !axis) return state;
    const extent = wholeDomain(state, axisId, context);
    const minSpan = minSpanOf(axis, extent ? extent[1] - extent[0] : undefined);
    const span = Math.max(current[1] - current[0], minSpan);
    const following = extent !== undefined && state.follow?.includes(axisId);
    const middle = (current[0] + current[1]) / 2;
    const requested: Range = following
        ? [extent[1] - span, extent[1]]
        : span > current[1] - current[0]
          ? [middle - span / 2, middle + span / 2]
          : current;
    const outcome = applyDomain(
        state,
        axisId,
        requested,
        context,
        following || undefined,
    );
    if (outcome.ok) return outcome.state;
    const { [axisId]: _reset, ...rest } = state.viewport;
    return withViewport(state, Object.freeze(rest), axisId, false);
}

/**
 * A log axis' domain panned by a ratio: both ends multiplied by `e^by`, stopped at the extent's
 * ends (when the extent is positive), so the axis stays as far zoomed as it was. What a pan of
 * a log axis asks `viewport.zoom` for (a `viewport.pan` moves both ends by the same distance).
 */
export function logPanned(
    domain: Range,
    by: number,
    extent: Range | undefined,
): Range {
    const from = Math.log(domain[0]);
    const until = Math.log(domain[1]);
    let step = by;
    if (extent && extent[0] > 0 && extent[1] > 0) {
        step = Math.min(step, Math.max(0, Math.log(extent[1]) - until));
        step = Math.max(step, Math.min(0, Math.log(extent[0]) - from));
    }
    return [Math.exp(from + step), Math.exp(until + step)];
}

/** A viewport command's result, without what only `viewport.follow` answers. */
function plain<S>(outcome: ReturnType<typeof applyDomain> & S) {
    if (!outcome.ok) return outcome;
    const { axisId, domain } = outcome.value;
    const value: ViewportResult = { axisId, domain };
    return applied(value, outcome.state);
}

export const viewportZoom = defineCommand({
    name: "viewport.zoom",
    description:
        "Zoom an axis: to a domain ([start, end] in the axis' units: epoch ms on a time axis, band places on a band axis, where band i is i to i + 1), or by a factor around a value (factor < 1 zooms in, > 1 out; by ratios on a log axis). The domain stays inside the axis' extent and above its minimum span (one band on a band axis); zooming out to the whole extent resets the axis.",
    payloadSchema: {
        type: "object",
        properties: {
            axisId: { type: "string", minLength: 1 },
            domain: {
                ...rangeSchema,
                description:
                    "the domain to show, [start, end] in the axis' units; give either this or `factor` with `around`",
            },
            factor: {
                type: "number",
                exclusiveMinimum: 0,
                description:
                    "how much of the current domain to show (< 1 zooms in, > 1 out); with `around`, instead of `domain`",
            },
            around: {
                type: "number",
                description:
                    "the value that keeps its place while the axis zooms by `factor`",
            },
        },
        required: ["axisId"],
        additionalProperties: false,
    },
    payloadIssues: (payload) => {
        const has = (field: string) => payload[field] !== undefined;
        const issue = (field: string, message: string) => ({
            path: `/${field}`,
            message,
        });
        if (has("domain")) {
            return ["factor", "around"]
                .filter(has)
                .map((field) => issue(field, "cannot go with a domain"));
        }
        if (!has("factor") && !has("around")) {
            return [issue("domain", "is required, or a factor and around")];
        }
        return ["factor", "around"]
            .filter((field) => !has(field))
            .map((field) => issue(field, "is required"));
    },
    resultSchema,
    reduce: (state, payload, context) => {
        // a field given as `undefined` is a field left out, as the schema reads it
        const domain = "domain" in payload ? payload.domain : undefined;
        if (domain !== undefined) {
            return plain(applyDomain(state, payload.axisId, domain, context));
        }
        const current =
            state.viewport[payload.axisId] ??
            wholeDomain(state, payload.axisId, context);
        if (!current) {
            return fail(
                "refused",
                `Axis "${payload.axisId}" has no domain to zoom yet`,
                "/axisId",
            );
        }
        // `payloadIssues` left the other form
        const { factor, around } = payload as Extract<
            typeof payload,
            { factor: number }
        >;
        const log =
            state.axes.find((axis) => axis.id === payload.axisId)?.scale ===
                "log" &&
            around > 0 &&
            current[0] > 0;
        return plain(
            applyDomain(
                state,
                payload.axisId,
                // a log axis zooms by ratios: the value under the pointer keeps its place
                log
                    ? [
                          around * (current[0] / around) ** factor,
                          around * (current[1] / around) ** factor,
                      ]
                    : [
                          around + (current[0] - around) * factor,
                          around + (current[1] - around) * factor,
                      ],
                context,
                undefined,
                true,
            ),
        );
    },
});

export const viewportPan = defineCommand({
    name: "viewport.pan",
    description:
        "Pan a zoomed axis by a distance in its units (positive moves towards larger values). It stops at the extent's ends; an axis that is not zoomed does not move.",
    payloadSchema: {
        type: "object",
        properties: {
            axisId: { type: "string", minLength: 1 },
            by: { type: "number" },
        },
        required: ["axisId", "by"],
        additionalProperties: false,
    },
    resultSchema,
    reduce: (state, payload, context) => {
        const current = state.viewport[payload.axisId];
        if (!current) {
            if (!state.axes.some((axis) => axis.id === payload.axisId)) {
                return fail(
                    "not_found",
                    `No axis "${payload.axisId}"`,
                    "/axisId",
                );
            }
            return applied({ axisId: payload.axisId, domain: null }, state);
        }
        return plain(
            applyDomain(
                state,
                payload.axisId,
                [current[0] + payload.by, current[1] + payload.by],
                context,
                undefined,
                true,
            ),
        );
    },
});

export const viewportFit = defineCommand({
    name: "viewport.fit",
    description:
        "Zoom several axes at once, as one step: to the given ranges (one per axis, [start, end] in the axis' units, in either order), or to the brush with `to: \"brush\"` (refused when nothing is brushed; the brush stays, clear it with `brush.clear`). Each range follows the rules of `viewport.zoom`: kept inside the axis' extent and above its minimum span. All apply or none does.",
    payloadSchema: {
        type: "object",
        properties: {
            ranges: {
                type: "array",
                items: axisRangeSchema,
                minItems: 1,
                description: "one range per axis; give either this or `to`",
            },
            to: {
                const: "brush",
                description: "zoom to the brush, instead of `ranges`",
            },
        },
        additionalProperties: false,
    },
    payloadIssues: (payload) => {
        if (payload.ranges === undefined) {
            return payload.to === undefined
                ? [{ path: "/ranges", message: 'is required, or to: "brush"' }]
                : [];
        }
        return payload.to === undefined
            ? []
            : [{ path: "/to", message: "cannot go with ranges" }];
    },
    resultSchema: {
        type: "object",
        properties: { axes: { type: "array", items: resultSchema } },
        required: ["axes"],
        additionalProperties: false,
    },
    reduce: (state, payload, context) => {
        // a field given as `undefined` is a field left out, as the schema reads it
        const given = "ranges" in payload ? payload.ranges : undefined;
        const toBrush = given === undefined;
        if (toBrush && !state.brush) {
            return fail("refused", "There is no brush to fit", "/to");
        }
        const ranges = given ?? state.brush?.ranges ?? [];
        const seen = new Set<string>();
        const axes: ViewportResult[] = [];
        let working = state;
        for (let i = 0; i < ranges.length; i++) {
            const { axisId, range } = ranges[i] as (typeof ranges)[number];
            const at = (field: string) =>
                toBrush ? "/to" : `/ranges/${i}/${field}`;
            if (seen.has(axisId)) {
                return fail(
                    "refused",
                    `Axis "${axisId}" has a range already`,
                    at("axisId"),
                );
            }
            seen.add(axisId);
            const outcome = plain(
                applyDomain(
                    working,
                    axisId,
                    [Math.min(...range), Math.max(...range)],
                    context,
                ),
            );
            if (!outcome.ok) {
                return fail(
                    outcome.error.code,
                    outcome.error.message,
                    at(outcome.error.path === "/axisId" ? "axisId" : "range"),
                );
            }
            working = outcome.state;
            axes.push(outcome.value);
        }
        return applied({ axes }, working);
    },
});

export const viewportReset = defineCommand({
    name: "viewport.reset",
    description:
        "Show an axis' whole extent again, or every axis' when no axis is given.",
    payloadSchema: {
        type: "object",
        properties: { axisId: { type: "string", minLength: 1 } },
        additionalProperties: false,
    },
    resultSchema: {
        type: "object",
        properties: { axisIds: { type: "array", items: { type: "string" } } },
        required: ["axisIds"],
        additionalProperties: false,
    },
    reduce: (state, payload) => {
        if (payload.axisId !== undefined) {
            if (!state.axes.some((axis) => axis.id === payload.axisId)) {
                return fail(
                    "not_found",
                    `No axis "${payload.axisId}"`,
                    "/axisId",
                );
            }
            const { [payload.axisId]: _removed, ...rest } = state.viewport;
            return applied(
                { axisIds: [payload.axisId] },
                withViewport(state, Object.freeze(rest), payload.axisId, false),
            );
        }
        return applied(
            { axisIds: Object.keys(state.viewport) },
            withViewport(state, Object.freeze({}), undefined, false),
        );
    },
});

export const viewportFollow = defineCommand({
    name: "viewport.follow",
    description:
        "Make a zoomed axis follow the end of its extent as the data grows (a live feed): its domain moves to the end, keeping its span, and stays there on every append until a zoom or a pan takes it away. `follow: false` leaves the domain where it is and stops following. An axis that is not zoomed shows its whole extent and needs no following. Panning or zooming a domain to the end of the extent follows too.",
    payloadSchema: {
        type: "object",
        properties: {
            axisId: { type: "string", minLength: 1 },
            follow: { type: "boolean" },
        },
        required: ["axisId"],
        additionalProperties: false,
    },
    resultSchema: {
        type: "object",
        properties: {
            axisId: { type: "string" },
            domain: { oneOf: [rangeSchema, { type: "null" }] },
            following: { type: "boolean" },
        },
        required: ["axisId", "domain", "following"],
        additionalProperties: false,
    },
    reduce: (state, payload, context) => {
        const { axisId } = payload;
        if (!state.axes.some((axis) => axis.id === axisId)) {
            return fail("not_found", `No axis "${axisId}"`, "/axisId");
        }
        const current = state.viewport[axisId];
        if (!current) {
            return applied({ axisId, domain: null, following: false }, state);
        }
        if (payload.follow === false) {
            return applied(
                { axisId, domain: current, following: false },
                state.follow?.includes(axisId)
                    ? withViewport(state, state.viewport, axisId, false)
                    : state,
            );
        }
        const extent = wholeDomain(state, axisId, context);
        if (!extent) {
            return fail(
                "refused",
                `Axis "${axisId}" has no extent to follow`,
                "/axisId",
            );
        }
        return applyDomain(
            state,
            axisId,
            [extent[1] - (current[1] - current[0]), extent[1]],
            context,
            true,
        );
    },
});
