import { withFocus } from "../navigation/chart-focus.ts";
import { pointRefSchema } from "../schema/chart-schema.ts";
import { applied, defineCommand, fail } from "./define-command.ts";

export const pointFocus = defineCommand({
    name: "point.focus",
    description:
        "Focus a point (series id and index): the keyboard's focus goes to the point level, on that point. A point of a hidden series, or an index past the series' data, cannot be focused. To move from the focused point, use the focus.* commands.",
    payloadSchema: pointRefSchema,
    resultSchema: pointRefSchema,
    reduce: (state, payload, context) => {
        const series = state.series.find(
            (entry) => entry.id === payload.seriesId,
        );
        if (!series) {
            return fail(
                "not_found",
                `No series "${payload.seriesId}"`,
                "/seriesId",
            );
        }
        if (series.hidden) {
            return fail(
                "refused",
                `Series "${payload.seriesId}" is hidden`,
                "/seriesId",
            );
        }
        // the model knows the points only through its data store: without one, any index
        const length = context.data
            ? (context.data.get(payload.seriesId)?.length ?? 0)
            : Number.POSITIVE_INFINITY;
        if (payload.index >= length) {
            return fail(
                "refused",
                `Series "${payload.seriesId}" has no point ${payload.index}`,
                "/index",
            );
        }
        const next = withFocus(state, { level: "point", ...payload });
        return applied(next.focusedPoint as typeof payload, next);
    },
});

export const pointBlur = defineCommand({
    name: "point.blur",
    description:
        "Focus nothing inside the chart: the keyboard's focus goes back to the chart level, from a point or from a series.",
    payloadSchema: { type: "object", additionalProperties: false },
    resultSchema: { type: "null" },
    reduce: (state) => applied(null, withFocus(state, { level: "chart" })),
});
