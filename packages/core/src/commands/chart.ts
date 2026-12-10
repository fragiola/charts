import type { ChartState } from "../model/chart-types.ts";
import { timeZoneSchema, weekStartSchema } from "../schema/chart-schema.ts";
import { isTimeZone } from "../time-zone/is-time-zone.ts";
import { applied, defineCommand, fail } from "./define-command.ts";

/** What `chart.set` answers: the chart's own fields as they are after it (null: the default). */
const resultOf = (state: ChartState) => ({
    timeZone: state.timeZone ?? null,
    weekStart: state.weekStart ?? null,
});

export const chartSet = defineCommand({
    name: "chart.set",
    description:
        'Change what belongs to the whole chart. `timeZone`: the zone its time axes put midnight in and dates are written in (an IANA name such as "Europe/Lisbon", "UTC", or "local"); null goes back to the host\'s zone. `weekStart`: the day its weeks start on (weekly ticks, weekly bars), ISO 8601 from 1 (Monday) to 7 (Sunday); null goes back to Monday. A field left out stays as it is.',
    payloadSchema: {
        type: "object",
        properties: {
            timeZone: {
                description: timeZoneSchema.description,
                oneOf: [timeZoneSchema, { type: "null" }],
            },
            weekStart: {
                description: weekStartSchema.description,
                oneOf: [weekStartSchema, { type: "null" }],
            },
        },
        additionalProperties: false,
    },
    resultSchema: {
        type: "object",
        properties: {
            timeZone: { oneOf: [{ type: "string" }, { type: "null" }] },
            weekStart: { oneOf: [weekStartSchema, { type: "null" }] },
        },
        required: ["timeZone", "weekStart"],
        additionalProperties: false,
    },
    reduce: (state, payload) => {
        const { timeZone, weekStart } = payload;
        if (
            timeZone !== undefined &&
            timeZone !== null &&
            !isTimeZone(timeZone)
        ) {
            return fail(
                "refused",
                `"${timeZone}" names no time zone`,
                "/timeZone",
            );
        }
        const zoneChanged =
            timeZone !== undefined &&
            (timeZone ?? undefined) !== state.timeZone;
        const weekChanged =
            weekStart !== undefined &&
            (weekStart ?? undefined) !== state.weekStart;
        if (!zoneChanged && !weekChanged) {
            return applied(resultOf(state), state);
        }
        const {
            timeZone: previousZone,
            weekStart: previousWeek,
            ...rest
        } = state;
        const zone = zoneChanged ? (timeZone ?? undefined) : previousZone;
        const week = weekChanged ? (weekStart ?? undefined) : previousWeek;
        const next: ChartState = Object.freeze({
            ...rest,
            ...(zone !== undefined ? { timeZone: zone } : {}),
            ...(week !== undefined ? { weekStart: week } : {}),
        });
        return applied(resultOf(next), next);
    },
});
