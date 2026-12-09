import type { PointRef } from "../model/chart-types.ts";
import { applied, defineCommand, fail, nextState } from "./define-command.ts";

export const pointsShift = defineCommand({
    name: "points.shift",
    description:
        "Move every reference to a series' points (the focused point, the selection, the point the focus returns to) by a number of indexes, after the series' data moved under them: `by: -100` when its 100 oldest points were dropped. A reference that falls before the first point is let go (the focus goes up to the point's series, the point leaves the selection). The engine runs it when a data store drops a series' head; an app that replaces a series' data itself runs it with what it knows.",
    payloadSchema: {
        type: "object",
        properties: {
            seriesId: { type: "string", minLength: 1 },
            by: { type: "integer" },
        },
        required: ["seriesId", "by"],
        additionalProperties: false,
    },
    resultSchema: {
        type: "object",
        properties: {
            seriesId: { type: "string" },
            by: { type: "integer" },
            dropped: { type: "integer" },
        },
        required: ["seriesId", "by", "dropped"],
        additionalProperties: false,
    },
    reduce: (state, payload) => {
        const { seriesId, by } = payload;
        if (!state.series.some((entry) => entry.id === seriesId)) {
            return fail("not_found", `No series "${seriesId}"`, "/seriesId");
        }
        let dropped = 0;
        let moved = false;
        const shift = (point: PointRef): PointRef | null => {
            if (point.seriesId !== seriesId || by === 0) return point;
            moved = true;
            if (point.index + by < 0) {
                dropped += 1;
                return null;
            }
            return Object.freeze({ seriesId, index: point.index + by });
        };
        const selection = Object.freeze(
            state.selection
                .map(shift)
                .filter((point): point is PointRef => point !== null),
        );
        const focusedPoint = state.focusedPoint
            ? shift(state.focusedPoint)
            : null;
        // a focused point that fell off leaves the focus on its series, not out of the walk
        const fellOff = state.focusedPoint !== null && focusedPoint === null;
        // the point `focus.in` goes back to moves too; one that fell off is forgotten
        const back = state.focusReturn;
        let focusReturn = back;
        if (back?.seriesId === seriesId && back.index !== undefined && by) {
            moved = true;
            focusReturn = Object.freeze(
                back.index + by < 0
                    ? { seriesId }
                    : { seriesId, index: back.index + by },
            );
        }
        return applied(
            { seriesId, by, dropped },
            moved
                ? nextState(state, {
                      selection,
                      focusedPoint,
                      ...(fellOff ? { focusedSeriesId: seriesId } : {}),
                      ...(focusReturn ? { focusReturn } : {}),
                  })
                : state,
        );
    },
});
