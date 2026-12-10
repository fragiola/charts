// The calendar interval a time bar spans (Issue #66): `[floor(x), ceil(x))` on the wall clock of
// its axis' zone. Minutes and hours are floored on the wall clock and last their real length (a
// day the clocks go back has 25 hourly bars); days and longer run from one local midnight to the
// next (or when the day starts, on a DST day whose midnight is skipped), so a daily bar is 23 or
// 25 hours long across a DST change and a monthly one is as long as its month.
import { fromEpochDay, toEpochDay } from "../time-zone/epoch-day.ts";
import {
    instantToLocal,
    localToInstant,
} from "../time-zone/local-to-instant.ts";
import { resolveTimeZone } from "../time-zone/resolve-time-zone.ts";
import type { WeekStart } from "./time-ticks.ts";

/** The calendar interval each bar of a time axis spans. */
export type BarInterval =
    | "minute"
    | "hour"
    | "day"
    | "week"
    | "month"
    | "quarter"
    | "year";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** The months a bar of each long interval spans. */
const MONTHS = { month: 1, quarter: 3, year: 12 } as const;

/**
 * The instants the interval holding `at` starts and ends at, `[start, end)`, on the wall clock of
 * `timeZone` (`"UTC"`, an IANA name or `"local"`); weeks start on `weekStart` (ISO, 1 Monday).
 */
export function timeBarSpan(
    at: number,
    interval: BarInterval,
    timeZone = "UTC",
    weekStart: WeekStart = 1,
): readonly [number, number] {
    if (!Number.isFinite(at)) return [Number.NaN, Number.NaN];
    const zone = resolveTimeZone(timeZone);
    const local = instantToLocal(at, zone);
    if (interval === "minute" || interval === "hour") {
        const size = interval === "minute" ? MINUTE : HOUR;
        const start = at - (local - Math.floor(local / size) * size);
        return [start, start + size];
    }
    const day = Math.floor(local / DAY);
    let first: number;
    let next: number;
    if (interval === "day") {
        first = day;
        next = day + 1;
    } else if (interval === "week") {
        // the local epoch's day 0 (1970-01-01) is a Thursday (ISO day 4)
        first = day - ((((day + 4 - weekStart) % 7) + 7) % 7);
        next = first + 7;
    } else {
        const months = MONTHS[interval];
        const { year, month } = fromEpochDay(day);
        const start = Math.floor((month - 1) / months) * months + 1;
        first = toEpochDay({ year, month: start, day: 1 });
        next = toEpochDay({ year, month: start + months, day: 1 });
    }
    return [
        localToInstant(first * DAY, zone),
        localToInstant(next * DAY, zone),
    ];
}
