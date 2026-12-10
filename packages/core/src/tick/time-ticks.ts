// Time ticks across zoom levels, from milliseconds to years, calendar-aligned on the wall clock of
// a zone: hours on multiples of the step within the day, days at midnight (or when the day starts,
// on a DST day whose midnight is skipped), weeks on their first day (Monday by default, ISO 8601;
// `weekStart` names another), months on their first
// day, years on January 1. No date library: wall clocks go through `Intl` (src/time-zone/). Values
// only; formatting is the app's.
//
// Across a DST change: a wall clock the clocks skip lands past the gap, and the hour they repeat
// keeps its ticks (the second 01:00 and its minutes), so ticks below a day stay evenly spaced in
// real time wherever the step allows it.
import { fromEpochDay, toEpochDay } from "../time-zone/epoch-day.ts";
import {
    instantToLocal,
    localToInstant,
} from "../time-zone/local-to-instant.ts";
import { resolveTimeZone } from "../time-zone/resolve-time-zone.ts";
import { linearTickStep } from "./linear-ticks.ts";

export type TimeUnit =
    | "millisecond"
    | "second"
    | "minute"
    | "hour"
    | "day"
    | "week"
    | "month"
    | "year";

/** The calendar step between ticks: `{ unit: "hour", step: 6 }` is every six hours. */
export interface TimeInterval {
    readonly unit: TimeUnit;
    readonly step: number;
}

export interface TimeTicks {
    /** instants (epoch ms), ascending, inside the domain */
    readonly values: number[];
    /** the interval they follow: the app picks its format from it */
    readonly interval: TimeInterval;
}

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;
const MONTH = 30 * DAY;
const YEAR = 365 * DAY;

const UNIT_MS: Record<TimeUnit, number> = {
    millisecond: 1,
    second: SECOND,
    minute: MINUTE,
    hour: HOUR,
    day: DAY,
    week: WEEK,
    month: MONTH,
    year: YEAR,
};

/** The intervals below a year, each step dividing its parent unit, finest first. */
const INTERVALS: readonly TimeInterval[] = [
    ...[1, 2, 5, 10, 20, 50, 100, 200, 500].map((step) => ({
        unit: "millisecond" as const,
        step,
    })),
    ...[1, 2, 5, 10, 15, 30].map((step) => ({ unit: "second" as const, step })),
    ...[1, 2, 5, 10, 15, 30].map((step) => ({ unit: "minute" as const, step })),
    ...[1, 2, 3, 6, 12].map((step) => ({ unit: "hour" as const, step })),
    ...[1, 2].map((step) => ({ unit: "day" as const, step })),
    { unit: "week", step: 1 },
    ...[1, 2, 3, 6].map((step) => ({ unit: "month" as const, step })),
];

/** Never more than this many candidates per call, whatever the input. */
const MAX_CANDIDATES = 10_000;

/** The interval for about `count` ticks over `span` milliseconds. */
export function timeTickInterval(span: number, count: number): TimeInterval {
    const target = span / Math.max(1, count);
    if (target >= YEAR * 0.75) {
        const step = Math.max(1, linearTickStep(0, span / YEAR, count));
        return { unit: "year", step: Math.round(step) };
    }
    let best = INTERVALS[0] as TimeInterval;
    let bestError = Number.POSITIVE_INFINITY;
    for (const interval of INTERVALS) {
        const error = Math.abs(
            Math.log((UNIT_MS[interval.unit] * interval.step) / target),
        );
        if (error < bestError) {
            best = interval;
            bestError = error;
        }
    }
    return best;
}

/**
 * The day a week starts on, ISO 8601: 1 is Monday (the default), 7 is Sunday.
 */
export type WeekStart = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** The local-epoch candidates (wall clocks counted as UTC) of an interval over a local range. */
function localCandidates(
    interval: TimeInterval,
    localStart: number,
    localEnd: number,
    weekStart: WeekStart,
): number[] {
    const { unit, step } = interval;
    const candidates: number[] = [];
    if (unit === "month" || unit === "year") {
        const first = fromEpochDay(Math.floor(localStart / DAY));
        let year = first.year;
        let month = unit === "year" ? 1 : first.month;
        if (unit === "year") {
            year = Math.floor(year / step) * step;
        } else {
            month = Math.floor((month - 1) / step) * step + 1;
        }
        while (candidates.length < MAX_CANDIDATES) {
            const local = toEpochDay({ year, month, day: 1 }) * DAY;
            if (local > localEnd) {
                break;
            }
            candidates.push(local);
            if (unit === "year") {
                year += step;
            } else {
                month += step;
                if (month > 12) {
                    month -= 12;
                    year += 1;
                }
            }
        }
        return candidates;
    }
    if (unit === "week") {
        // the weeks' first days: the local epoch's day 0 (1970-01-01) is a Thursday (ISO day 4)
        let epochDay = Math.floor(localStart / DAY);
        epochDay -= (((epochDay + 4 - weekStart) % 7) + 7) % 7;
        while (candidates.length < MAX_CANDIDATES) {
            const local = epochDay * DAY;
            if (local > localEnd) {
                break;
            }
            candidates.push(local);
            epochDay += 7 * step;
        }
        return candidates;
    }
    if (unit === "day") {
        let epochDay = Math.floor(localStart / DAY);
        while (candidates.length < MAX_CANDIDATES) {
            const local = epochDay * DAY;
            if (local > localEnd) {
                break;
            }
            // every `step` days of the month: 1, 3, 5, ... (a month boundary resets the count)
            if ((fromEpochDay(epochDay).day - 1) % step === 0) {
                candidates.push(local);
            }
            epochDay += 1;
        }
        return candidates;
    }
    // sub-day units: multiples of the step on the wall clock (the step divides its parent unit,
    // so the multiples of the local epoch are aligned within the day)
    const size = UNIT_MS[unit] * step;
    for (
        let local = Math.floor(localStart / size) * size;
        local <= localEnd && candidates.length < MAX_CANDIDATES;
        local += size
    ) {
        candidates.push(local);
    }
    return candidates;
}

/**
 * About `count` calendar-aligned ticks between the instants `start` and `end`, on the wall clock
 * of `timeZone` (`"UTC"`, an IANA name, or `"local"` for the host's zone); weekly ticks on the
 * `weekStart` day (default 1, Monday). A wall clock a DST change skips lands past the gap and a
 * repeated one at its first instant, so ticks stay unique and ascending.
 */
export function timeTicks(
    start: number,
    end: number,
    count: number,
    timeZone = "UTC",
    weekStart: WeekStart = 1,
): TimeTicks {
    const low = Math.min(start, end);
    const high = Math.max(start, end);
    const interval = timeTickInterval(high - low, count);
    if (!Number.isFinite(low) || !Number.isFinite(high)) {
        return { values: [], interval };
    }
    const zone = resolveTimeZone(timeZone);
    // below a day, the wall clocks of an hour the clocks repeat are met once: the ticks of its
    // second pass are the ones a step after the last, in real time
    const size = UNIT_MS[interval.unit] * interval.step;
    const repeats = size < DAY && zone !== "UTC";
    const values: number[] = [];
    let previous = Number.NaN;
    const add = (instant: number) => {
        if (instant >= low && instant <= high) values.push(instant);
    };
    const localLow = instantToLocal(low, zone);
    for (const local of localCandidates(
        interval,
        localLow,
        instantToLocal(high, zone) + DAY,
        weekStart,
    )) {
        let instant = localToInstant(local, zone);
        if (repeats && instant < low) {
            // a repeated wall clock whose first pass is before the range: its second pass, on
            // the clock the range starts on (a range that starts inside the repeated hour)
            const second = local - (localLow - low);
            if (second > instant && instantToLocal(second, zone) === local) {
                instant = second;
            }
        }
        if (instant <= previous) {
            continue;
        }
        if (repeats) {
            for (
                let between = previous + size;
                instant - between >= size && values.length < MAX_CANDIDATES;
                between += size
            ) {
                add(between);
            }
        }
        add(instant);
        previous = instant;
    }
    return { values, interval };
}

/**
 * The first tick boundary at or before `at`, and the first at or after it, for `interval` (weeks
 * start on `weekStart`, default 1, Monday).
 */
export function timeIntervalBounds(
    at: number,
    interval: TimeInterval,
    timeZone = "UTC",
    weekStart: WeekStart = 1,
): readonly [number, number] {
    const zone = resolveTimeZone(timeZone);
    const local = instantToLocal(at, zone);
    const span = UNIT_MS[interval.unit] * interval.step;
    const candidates = localCandidates(
        interval,
        local - span * 2,
        local + span * 2,
        weekStart,
    ).map((candidate) => localToInstant(candidate, zone));
    let floor = at;
    let ceil = at;
    for (const candidate of candidates) {
        if (candidate <= at) {
            floor = candidate;
        }
    }
    for (const candidate of candidates) {
        if (candidate >= at) {
            ceil = candidate;
            break;
        }
    }
    return [floor, ceil];
}
