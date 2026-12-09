// The navigation commands: the moves of the keyboard's focus over the chart's three levels
// (chart, series, point). They are model commands, so a key, an assistant's tool call or any
// other input moves the focus the same way; where each lands is `navigate`'s answer.
import type { ChartFocus, ChartState } from "../model/chart-types.ts";
import { focusOf, withFocus } from "../navigation/chart-focus.ts";
import { type FocusMove, navigate } from "../navigation/navigate.ts";
import { chartFocusSchema } from "../schema/chart-schema.ts";
import {
    type Applied,
    applied,
    defineCommand,
    type Failure,
    fail,
    type ReduceContext,
} from "./define-command.ts";
import { viewportPan } from "./viewport.ts";

/** A point brought into view sits this share of the span inside the edge it came in from. */
const VIEW_MARGIN = 0.1;

const emptySchema = { type: "object", additionalProperties: false } as const;

const toSchema = {
    type: "object",
    properties: { to: { enum: ["next", "previous"] } },
    required: ["to"],
    additionalProperties: false,
} as const;

const scopeSchema = {
    type: "object",
    properties: {
        scope: {
            enum: ["view", "all"],
            description:
                'among points: "view" (default) stays in the zoomed view, "all" is the whole series',
        },
    },
    additionalProperties: false,
} as const;

const LEVELS =
    " The focus has three levels: the chart, one of its series, a point of a series. The result is where the focus is now.";

/**
 * The state with a zoomed x axis panned just enough to show a focused point (a band axis counts
 * in band places: a bar's band is its index', any other point's its category's).
 */
function broughtIntoView(
    state: ChartState,
    focus: ChartFocus,
    context: ReduceContext,
): ChartState {
    if (focus.level !== "point") return state;
    const series = state.series.find((entry) => entry.id === focus.seriesId);
    const stored = context.data?.get(focus.seriesId);
    const domain = series && state.viewport[series.xAxisId];
    if (!series || !stored || !domain) return state;
    const band =
        state.axes.find((axis) => axis.id === series.xAxisId)?.scale === "band";
    const x = band
        ? (series.kind === "bar"
              ? focus.index
              : (stored.x[focus.index] as number)) + 0.5
        : (stored.x[focus.index] as number);
    const margin = (domain[1] - domain[0]) * VIEW_MARGIN;
    const by =
        x < domain[0]
            ? x - domain[0] - margin
            : x > domain[1]
              ? x - domain[1] + margin
              : 0;
    if (by === 0) return state;
    const panned = viewportPan.reduce(
        state,
        { axisId: series.xAxisId, by },
        context,
    );
    return panned.ok ? panned.state : state;
}

/** Runs a move: the focus where `navigate` says, its point in view, the place it left kept. */
function moved(
    state: ChartState,
    move: FocusMove,
    context: ReduceContext,
): Applied<ChartFocus> | Failure {
    const { data, navigation } = context;
    if (!data) {
        return fail(
            "refused",
            "The model has no data to navigate: pass `data` (the chart's data store) to createChartModel",
        );
    }
    const result = navigate(state, move, {
        data,
        options: navigation,
        domainOf: (series) =>
            state.axes.find((axis) => axis.id === series.xAxisId)?.scale ===
            "band"
                ? undefined
                : state.viewport[series.xAxisId],
    });
    if (!result.ok) return fail("refused", result.reason);
    const { focus } = result;
    const from = focusOf(state);
    // what a model that remembers goes back to: the series and the point the focus leaves
    const left =
        !navigation.remember || move.move !== "out" || from.level === "chart"
            ? undefined
            : from.level === "point"
              ? { seriesId: from.seriesId, index: from.index }
              : state.focusReturn?.seriesId === from.seriesId
                ? state.focusReturn
                : { seriesId: from.seriesId };
    return applied(
        focus,
        broughtIntoView(withFocus(state, focus, left), focus, context),
    );
}

export const focusNext = defineCommand({
    name: "focus.next",
    description: `Move the focus to the next sibling: the next visible series (document order), or the next point of the focused series in x order (points with no value are skipped; a zoomed axis pans to show it). From the chart, it enters the first series. Refused at the last one unless the model wraps.${LEVELS}`,
    payloadSchema: emptySchema,
    resultSchema: chartFocusSchema,
    reduce: (state, _payload, context) =>
        moved(state, { move: "next" }, context),
});

export const focusPrevious = defineCommand({
    name: "focus.previous",
    description: `Move the focus to the previous sibling: the previous visible series, or the previous point of the focused series in x order. From the chart, it enters the last series. Refused at the first one unless the model wraps.${LEVELS}`,
    payloadSchema: emptySchema,
    resultSchema: chartFocusSchema,
    reduce: (state, _payload, context) =>
        moved(state, { move: "previous" }, context),
});

export const focusFirst = defineCommand({
    name: "focus.first",
    description: `Move the focus to the first sibling: the first visible series, or the focused series' first point (in the zoomed view by default, of the whole series with scope "all").${LEVELS}`,
    payloadSchema: scopeSchema,
    resultSchema: chartFocusSchema,
    reduce: (state, payload, context) =>
        moved(state, { move: "first", ...payload }, context),
});

export const focusLast = defineCommand({
    name: "focus.last",
    description: `Move the focus to the last sibling: the last visible series, or the focused series' last point (in the zoomed view by default, of the whole series with scope "all").${LEVELS}`,
    payloadSchema: scopeSchema,
    resultSchema: chartFocusSchema,
    reduce: (state, payload, context) =>
        moved(state, { move: "last", ...payload }, context),
});

export const focusPage = defineCommand({
    name: "focus.page",
    description: `Jump the focus a tenth of the points in view forward ("next") or back ("previous") in the focused series, stopping at its ends; among series, one series. Use it to cross a long series quickly.${LEVELS}`,
    payloadSchema: toSchema,
    resultSchema: chartFocusSchema,
    reduce: (state, payload, context) =>
        moved(state, { move: "page", to: payload.to }, context),
});

export const focusAcross = defineCommand({
    name: "focus.across",
    description: `Move the focus to the next or previous visible series, staying at the same x: from a point, the point of the other series nearest in x; from a series, that series. Use it to compare series at one x.${LEVELS}`,
    payloadSchema: toSchema,
    resultSchema: chartFocusSchema,
    reduce: (state, payload, context) =>
        moved(state, { move: "across", to: payload.to }, context),
});

export const focusIn = defineCommand({
    name: "focus.in",
    description: `Drill the focus in one level: from the chart to its first visible series, from a series to its first point in view (a model that remembers goes back to where focus.out left). Refused on a point.${LEVELS}`,
    payloadSchema: emptySchema,
    resultSchema: chartFocusSchema,
    reduce: (state, _payload, context) => moved(state, { move: "in" }, context),
});

export const focusOut = defineCommand({
    name: "focus.out",
    description: `Drill the focus out one level: from a point to its series, from a series to the chart (nothing inside it is focused). Refused on the chart.${LEVELS}`,
    payloadSchema: emptySchema,
    resultSchema: chartFocusSchema,
    reduce: (state, _payload, context) =>
        moved(state, { move: "out" }, context),
});
