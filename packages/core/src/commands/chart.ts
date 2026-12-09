import { timeZoneSchema } from "../schema/chart-schema.ts";
import { isTimeZone } from "../time-zone/is-time-zone.ts";
import { applied, defineCommand, fail } from "./define-command.ts";

export const chartSet = defineCommand({
    name: "chart.set",
    description:
        'Change what belongs to the whole chart. `timeZone`: the zone its time axes put midnight in and dates are written in (an IANA name such as "Europe/Lisbon", "UTC", or "local"); null goes back to the host\'s zone. A field left out stays as it is.',
    payloadSchema: {
        type: "object",
        properties: {
            timeZone: {
                description: timeZoneSchema.description,
                oneOf: [timeZoneSchema, { type: "null" }],
            },
        },
        additionalProperties: false,
    },
    resultSchema: {
        type: "object",
        properties: {
            timeZone: { oneOf: [{ type: "string" }, { type: "null" }] },
        },
        required: ["timeZone"],
        additionalProperties: false,
    },
    reduce: (state, payload) => {
        const { timeZone } = payload;
        if (
            timeZone === undefined ||
            (timeZone ?? undefined) === state.timeZone
        ) {
            return applied({ timeZone: state.timeZone ?? null }, state);
        }
        if (timeZone !== null && !isTimeZone(timeZone)) {
            return fail(
                "refused",
                `"${timeZone}" names no time zone`,
                "/timeZone",
            );
        }
        const { timeZone: _previous, ...rest } = state;
        return applied(
            { timeZone },
            Object.freeze({
                ...rest,
                ...(timeZone !== null ? { timeZone } : {}),
            }),
        );
    },
});
