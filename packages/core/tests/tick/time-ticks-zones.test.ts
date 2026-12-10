// Time ticks where the wall clock is not UTC's: DST changes, half-hour and quarter-hour zones,
// weeks and months. The suite runs with `TZ=America/New_York` (vitest.config.ts), so the
// "local" zone meets a DST day and no expectation passes by the host happening to be on UTC.
import { describe, expect, it } from "vitest";
import { createTimeScale } from "../../src/scale/create-time-scale.ts";
import {
    timeIntervalBounds,
    timeTickInterval,
    timeTicks,
} from "../../src/tick/time-ticks.ts";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** The wall clock of an instant in a zone: `YYYY-MM-DD HH:mm`, and its weekday. */
function wall(at: number, timeZone: string): string {
    const parts = Object.fromEntries(
        new Intl.DateTimeFormat("en-CA", {
            timeZone,
            hourCycle: "h23",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            weekday: "short",
        })
            .formatToParts(at)
            .map((part) => [part.type, part.value]),
    );
    return `${parts.weekday} ${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
}
const clock = (at: number, timeZone: string) => wall(at, timeZone).slice(-5);
const gaps = (values: readonly number[]) =>
    values.slice(1).map((value, i) => value - (values[i] as number));

describe("the suite's own zone", () => {
    it("is not UTC: it has DST", () => {
        expect(process.env.TZ).toBe("America/New_York");
        expect(new Date(Date.UTC(2026, 0, 1)).getTimezoneOffset()).toBe(300);
        expect(new Date(Date.UTC(2026, 6, 1)).getTimezoneOffset()).toBe(240);
    });

    it('"local" day ticks are the host\'s midnights, across both DST changes', () => {
        for (const [from, to] of [
            [Date.UTC(2026, 2, 5), Date.UTC(2026, 2, 12)],
            [Date.UTC(2026, 9, 29), Date.UTC(2026, 10, 4)],
        ] as const) {
            const ticks = timeTicks(from, to, 7, "local");
            expect(ticks.interval).toEqual({ unit: "day", step: 1 });
            expect(ticks.values.length).toBeGreaterThanOrEqual(6);
            for (const value of ticks.values) {
                const date = new Date(value);
                expect([date.getHours(), date.getMinutes()]).toEqual([0, 0]);
            }
        }
    });
});

describe("timeTicks when the clocks go forward (New York, 2026-03-08, 02:00 → 03:00)", () => {
    const zone = "America/New_York";
    /** 2026-03-08 at a UTC hour (the change is at 07:00 UTC). */
    const at = (hour: number, minute = 0) => Date.UTC(2026, 2, 8, hour, minute);

    it("10 minutes: the skipped hour has no tick, the others stay 10 minutes apart", () => {
        const ticks = timeTicks(at(6, 30), at(7, 30), 6, zone);
        expect(ticks.interval).toEqual({ unit: "minute", step: 10 });
        expect(ticks.values.map((value) => clock(value, zone))).toEqual([
            "01:30",
            "01:40",
            "01:50",
            "03:00",
            "03:10",
            "03:20",
            "03:30",
        ]);
        expect(new Set(gaps(ticks.values))).toEqual(new Set([10 * MINUTE]));
    });

    it("1 hour: an hour apart in real time, 02:00 never shown", () => {
        const ticks = timeTicks(at(4), at(10), 6, zone);
        expect(ticks.interval).toEqual({ unit: "hour", step: 1 });
        expect(ticks.values.map((value) => clock(value, zone))).toEqual([
            "23:00",
            "00:00",
            "01:00",
            "03:00",
            "04:00",
            "05:00",
            "06:00",
        ]);
        expect(new Set(gaps(ticks.values))).toEqual(new Set([HOUR]));
    });

    it("2 hours: on even wall hours, the skipped one landing past the gap; unique and ascending", () => {
        const ticks = timeTicks(at(3), at(15), 6, zone);
        expect(ticks.interval).toEqual({ unit: "hour", step: 2 });
        expect(ticks.values.map((value) => clock(value, zone))).toEqual([
            "22:00",
            "00:00",
            "03:00",
            "04:00",
            "06:00",
            "08:00",
            "10:00",
        ]);
        expect(gaps(ticks.values).every((gap) => gap > 0)).toBe(true);
    });

    it("12 hours: midnight and noon, the short day 11 hours once", () => {
        const ticks = timeTicks(
            Date.UTC(2026, 2, 7, 5),
            Date.UTC(2026, 2, 10, 3),
            6,
            zone,
        );
        expect(ticks.interval).toEqual({ unit: "hour", step: 12 });
        expect(ticks.values.map((value) => clock(value, zone))).toEqual([
            "00:00",
            "12:00",
            "00:00",
            "12:00",
            "00:00",
            "12:00",
        ]);
        expect(gaps(ticks.values)).toEqual([
            12 * HOUR,
            12 * HOUR,
            11 * HOUR,
            12 * HOUR,
            12 * HOUR,
        ]);
    });

    it("days: every local midnight, the short day 23 hours", () => {
        const ticks = timeTicks(
            Date.UTC(2026, 2, 6, 5),
            Date.UTC(2026, 2, 11, 4),
            5,
            zone,
        );
        expect(ticks.interval).toEqual({ unit: "day", step: 1 });
        expect(ticks.values.map((value) => clock(value, zone))).toEqual(
            Array(6).fill("00:00"),
        );
        expect(gaps(ticks.values)).toEqual([DAY, DAY, 23 * HOUR, DAY, DAY]);
    });
});

describe("timeTicks when the clocks go back (New York, 2026-11-01, 02:00 → 01:00)", () => {
    const zone = "America/New_York";
    /** 2026-11-01 at a UTC hour (the change is at 06:00 UTC). */
    const at = (hour: number, minute = 0) =>
        Date.UTC(2026, 10, 1, hour, minute);

    it("10 minutes: the repeated hour keeps its ticks, all 10 minutes apart", () => {
        const ticks = timeTicks(at(5, 30), at(6, 30), 6, zone);
        expect(ticks.interval).toEqual({ unit: "minute", step: 10 });
        expect(ticks.values.map((value) => clock(value, zone))).toEqual([
            "01:30",
            "01:40",
            "01:50",
            "01:00",
            "01:10",
            "01:20",
            "01:30",
        ]);
        expect(new Set(gaps(ticks.values))).toEqual(new Set([10 * MINUTE]));
    });

    it("1 hour: 01:00 twice, an hour apart", () => {
        const ticks = timeTicks(at(4), at(9), 5, zone);
        expect(ticks.interval).toEqual({ unit: "hour", step: 1 });
        expect(ticks.values.map((value) => clock(value, zone))).toEqual([
            "00:00",
            "01:00",
            "01:00",
            "02:00",
            "03:00",
            "04:00",
        ]);
        expect(new Set(gaps(ticks.values))).toEqual(new Set([HOUR]));
    });

    it("2 hours: on even wall hours, the long stretch three hours once", () => {
        const ticks = timeTicks(at(2), at(14), 6, zone);
        expect(ticks.interval).toEqual({ unit: "hour", step: 2 });
        expect(ticks.values.map((value) => clock(value, zone))).toEqual([
            "22:00",
            "00:00",
            "02:00",
            "04:00",
            "06:00",
            "08:00",
        ]);
        expect(gaps(ticks.values)).toEqual([
            2 * HOUR,
            3 * HOUR,
            2 * HOUR,
            2 * HOUR,
            2 * HOUR,
        ]);
    });

    it("12 hours and days: the long day 25 hours, split 13 and 12", () => {
        const half = timeTicks(
            Date.UTC(2026, 9, 31, 4),
            Date.UTC(2026, 10, 3, 5),
            6,
            zone,
        );
        expect(half.interval).toEqual({ unit: "hour", step: 12 });
        expect(gaps(half.values)).toEqual([
            12 * HOUR,
            12 * HOUR,
            13 * HOUR,
            12 * HOUR,
            12 * HOUR,
            12 * HOUR,
        ]);
        const days = timeTicks(
            Date.UTC(2026, 9, 30, 4),
            Date.UTC(2026, 10, 4, 5),
            5,
            zone,
        );
        expect(days.values.map((value) => clock(value, zone))).toEqual(
            Array(6).fill("00:00"),
        );
        expect(gaps(days.values)).toEqual([DAY, DAY, 25 * HOUR, DAY, DAY]);
    });

    it("the ticks never repeat an instant and never go back, at any step", () => {
        for (const count of [2, 4, 8, 16, 40, 100]) {
            const { values } = timeTicks(at(0), at(12), count, zone);
            expect(gaps(values).every((gap) => gap > 0)).toBe(true);
            expect(
                values.every((value) => value >= at(0) && value <= at(12)),
            ).toBe(true);
        }
    });
});

describe("timeTicks in zones off the hour", () => {
    it("India (UTC+5:30): hour ticks on the wall's hours, half past in UTC", () => {
        const zone = "Asia/Kolkata";
        const ticks = timeTicks(
            Date.UTC(2026, 4, 17, 3),
            Date.UTC(2026, 4, 17, 9),
            6,
            zone,
        );
        expect(ticks.interval).toEqual({ unit: "hour", step: 1 });
        expect(ticks.values.map((value) => clock(value, zone))).toEqual([
            "09:00",
            "10:00",
            "11:00",
            "12:00",
            "13:00",
            "14:00",
        ]);
        expect(
            ticks.values.every(
                (value) => new Date(value).getUTCMinutes() === 30,
            ),
        ).toBe(true);
    });

    it("India: day ticks at its midnight (18:30 UTC), 6-hour ticks on its clock", () => {
        const zone = "Asia/Kolkata";
        const days = timeTicks(
            Date.UTC(2026, 4, 17),
            Date.UTC(2026, 4, 22),
            5,
            zone,
        );
        expect(days.interval).toEqual({ unit: "day", step: 1 });
        for (const value of days.values) {
            expect(clock(value, zone)).toBe("00:00");
            const utc = new Date(value);
            expect([utc.getUTCHours(), utc.getUTCMinutes()]).toEqual([18, 30]);
        }
        const hours = timeTicks(
            Date.UTC(2026, 4, 17),
            Date.UTC(2026, 4, 18),
            4,
            zone,
        );
        expect(hours.interval).toEqual({ unit: "hour", step: 6 });
        expect(hours.values.map((value) => clock(value, zone))).toEqual([
            "06:00",
            "12:00",
            "18:00",
            "00:00",
        ]);
    });

    it("Nepal (UTC+5:45): 15-minute ticks on the wall's quarters", () => {
        const zone = "Asia/Kathmandu";
        const ticks = timeTicks(
            Date.UTC(2026, 4, 17, 3),
            Date.UTC(2026, 4, 17, 4, 30),
            6,
            zone,
        );
        expect(ticks.interval).toEqual({ unit: "minute", step: 15 });
        expect(ticks.values.map((value) => clock(value, zone))).toEqual([
            "08:45",
            "09:00",
            "09:15",
            "09:30",
            "09:45",
            "10:00",
            "10:15",
        ]);
    });

    it("Adelaide (UTC+9:30 with DST): hour ticks through the repeated hour", () => {
        const zone = "Australia/Adelaide";
        // 2026-04-05: 03:00 ACDT → 02:00 ACST, at 16:30 UTC the day before
        const ticks = timeTicks(
            Date.UTC(2026, 3, 4, 14, 30),
            Date.UTC(2026, 3, 4, 18, 30),
            4,
            zone,
        );
        expect(ticks.interval).toEqual({ unit: "hour", step: 1 });
        expect(ticks.values.map((value) => clock(value, zone))).toEqual([
            "01:00",
            "02:00",
            "02:00",
            "03:00",
            "04:00",
        ]);
        expect(new Set(gaps(ticks.values))).toEqual(new Set([HOUR]));
    });

    it("Lord Howe (a 30-minute DST change): ticks stay on the wall's hours, unique and ascending", () => {
        const zone = "Australia/Lord_Howe";
        // 2026-04-05: 02:00 LHDT → 01:30 LHST, at 15:00 UTC the day before
        const hours = timeTicks(
            Date.UTC(2026, 3, 4, 12),
            Date.UTC(2026, 3, 4, 18),
            6,
            zone,
        );
        expect(hours.interval).toEqual({ unit: "hour", step: 1 });
        expect(
            hours.values.map((value) => clock(value, zone).slice(3)),
        ).toEqual(hours.values.map(() => "00"));
        expect(gaps(hours.values).every((gap) => gap >= HOUR)).toBe(true);
        expect(gaps(hours.values).filter((gap) => gap !== HOUR)).toEqual([
            1.5 * HOUR,
        ]);
        const minutes = timeTicks(
            Date.UTC(2026, 3, 4, 14, 30),
            Date.UTC(2026, 3, 4, 15, 30),
            6,
            zone,
        );
        expect(minutes.interval).toEqual({ unit: "minute", step: 10 });
        // the repeated half hour keeps its ticks
        expect(new Set(gaps(minutes.values))).toEqual(new Set([10 * MINUTE]));
        expect(minutes.values).toHaveLength(7);
    });
});

describe("weekly ticks", () => {
    const start = Date.UTC(2026, 4, 17, 13, 27);

    it("a span of a couple of months ticks every Monday", () => {
        expect(timeTickInterval(60 * DAY, 8)).toEqual({
            unit: "week",
            step: 1,
        });
        const ticks = timeTicks(start, start + 60 * DAY, 8, "UTC");
        expect(ticks.interval).toEqual({ unit: "week", step: 1 });
        expect(ticks.values.length).toBeGreaterThanOrEqual(8);
        for (const value of ticks.values) {
            expect(wall(value, "UTC")).toMatch(/^Mon .* 00:00$/);
        }
        expect(new Set(gaps(ticks.values))).toEqual(new Set([7 * DAY]));
        expect(wall(ticks.values[0] as number, "UTC")).toBe(
            "Mon 2026-05-18 00:00",
        );
    });

    it("between days and months: two days below, a month above", () => {
        expect(timeTickInterval(12 * DAY, 6)).toEqual({ unit: "day", step: 2 });
        expect(timeTickInterval(40 * DAY, 6)).toEqual({
            unit: "week",
            step: 1,
        });
        expect(timeTickInterval(150 * DAY, 6)).toEqual({
            unit: "month",
            step: 1,
        });
    });

    it("Mondays at the zone's midnight, across a DST change", () => {
        const zone = "America/New_York";
        const ticks = timeTicks(
            Date.UTC(2026, 1, 20),
            Date.UTC(2026, 3, 10),
            7,
            zone,
        );
        expect(ticks.interval).toEqual({ unit: "week", step: 1 });
        for (const value of ticks.values) {
            expect(wall(value, zone)).toMatch(/^Mon .* 00:00$/);
        }
        // the week of 2026-03-08 is an hour short
        expect(gaps(ticks.values).filter((gap) => gap !== 7 * DAY)).toEqual([
            7 * DAY - HOUR,
        ]);
    });

    it("a domain that starts on a Monday has its tick; before 1970 too", () => {
        const monday = Date.UTC(2026, 4, 18);
        expect(timeTicks(monday, monday + 40 * DAY, 6, "UTC").values[0]).toBe(
            monday,
        );
        const old = timeTicks(
            Date.UTC(1969, 10, 1),
            Date.UTC(1969, 11, 20),
            7,
            "UTC",
        );
        expect(old.interval.unit).toBe("week");
        for (const value of old.values) {
            expect(wall(value, "UTC")).toMatch(/^Mon /);
        }
    });

    it("nice widens a time domain to whole weeks", () => {
        const scale = createTimeScale({
            domain: [start, start + 60 * DAY],
            range: [0, 100],
        }).nice(8);
        expect(wall(scale.domain[0], "UTC")).toBe("Mon 2026-05-11 00:00");
        expect(wall(scale.domain[1], "UTC")).toMatch(/^Mon .* 00:00$/);
        expect(scale.domain[1]).toBeGreaterThanOrEqual(start + 60 * DAY);
        expect(
            timeIntervalBounds(start, { unit: "week", step: 1 }, "UTC"),
        ).toEqual([Date.UTC(2026, 4, 11), Date.UTC(2026, 4, 18)]);
    });
});

describe("monthly ticks", () => {
    it("the first of each month at the zone's midnight, across a year's end and both DST changes", () => {
        const zone = "America/New_York";
        const ticks = timeTicks(
            Date.UTC(2025, 9, 15),
            Date.UTC(2026, 11, 15),
            14,
            zone,
        );
        expect(ticks.interval).toEqual({ unit: "month", step: 1 });
        expect(ticks.values).toHaveLength(14);
        for (const value of ticks.values) {
            expect(wall(value, zone)).toMatch(/-01 00:00$/);
        }
        expect(wall(ticks.values[2] as number, zone)).toBe(
            "Thu 2026-01-01 00:00",
        );
        // months are 28 to 31 days, an hour more or less at a DST change
        for (const gap of gaps(ticks.values)) {
            expect(gap).toBeGreaterThanOrEqual(28 * DAY - HOUR);
            expect(gap).toBeLessThanOrEqual(31 * DAY + HOUR);
        }
    });

    it("quarters and half years start in January", () => {
        const quarters = timeTicks(
            Date.UTC(2025, 1, 10),
            Date.UTC(2026, 10, 10),
            7,
            "UTC",
        );
        expect(quarters.interval).toEqual({ unit: "month", step: 3 });
        expect(
            quarters.values.map((value) => new Date(value).getUTCMonth()),
        ).toEqual([3, 6, 9, 0, 3, 6, 9]);
        const halves = timeTicks(
            Date.UTC(2023, 1, 10),
            Date.UTC(2026, 10, 10),
            7,
            "UTC",
        );
        expect(halves.interval).toEqual({ unit: "month", step: 6 });
        expect(
            new Set(
                halves.values.map((value) => new Date(value).getUTCMonth()),
            ),
        ).toEqual(new Set([0, 6]));
    });

    it("February of a leap year is a tick like the others", () => {
        const ticks = timeTicks(
            Date.UTC(2024, 0, 20),
            Date.UTC(2024, 3, 5),
            3,
            "UTC",
        );
        expect(ticks.values).toEqual([
            Date.UTC(2024, 1, 1),
            Date.UTC(2024, 2, 1),
            Date.UTC(2024, 3, 1),
        ]);
    });
});

describe("timeTicks: degenerate domains", () => {
    it("a single instant: its tick when it is on the step, else none; never a throw", () => {
        const midnight = Date.UTC(2026, 4, 17);
        expect(timeTicks(midnight, midnight, 5, "UTC").values).toEqual([
            midnight,
        ]);
        expect(timeTicks(midnight + 1, midnight + 1, 5, "UTC").values).toEqual([
            midnight + 1,
        ]);
        expect(() =>
            timeTicks(midnight, midnight, 5, "America/New_York"),
        ).not.toThrow();
    });

    it("a descending domain: the same ticks, ascending", () => {
        const a = Date.UTC(2026, 2, 6);
        const b = Date.UTC(2026, 2, 12);
        expect(timeTicks(b, a, 6, "America/New_York")).toEqual(
            timeTicks(a, b, 6, "America/New_York"),
        );
    });

    it("a domain that is not finite, or a count of zero: no throw", () => {
        expect(timeTicks(Number.NaN, 5, 5).values).toEqual([]);
        expect(
            timeTicks(0, Number.POSITIVE_INFINITY, 5, "America/New_York")
                .values,
        ).toEqual([]);
        expect(() => timeTicks(0, DAY, 0)).not.toThrow();
        expect(() => timeTicks(0, DAY, Number.NaN)).not.toThrow();
    });

    it("a huge span is ticked in years, a bounded number of them", () => {
        const ticks = timeTicks(
            Date.UTC(-5000, 0, 1),
            Date.UTC(5000, 0, 1),
            8,
            "UTC",
        );
        expect(ticks.interval.unit).toBe("year");
        expect(ticks.values.length).toBeLessThanOrEqual(21);
        expect(ticks.values.length).toBeGreaterThanOrEqual(5);
    });
});

describe("timeTicks below ten seconds, off UTC", () => {
    // found in review: the candidates started a whole day before the range, and ran out before
    // reaching it whenever a day holds more steps than a call makes
    it("has the ticks UTC has, in every zone a whole number of minutes from it", () => {
        const from = Date.UTC(2026, 5, 10, 15, 0, 0, 250);
        for (const span of [50, 700, 4000, 20_000, 45_000]) {
            const utc = timeTicks(from, from + span, 8, "UTC");
            expect(utc.values.length).toBeGreaterThan(3);
            for (const zone of [
                "local",
                "America/New_York",
                "Asia/Kolkata",
                "Australia/Lord_Howe",
            ]) {
                expect(timeTicks(from, from + span, 8, zone)).toEqual(utc);
            }
        }
    });

    it("keeps its second ticks through the hour the clocks repeat", () => {
        // New York, 2026-11-01: 05:59:50Z is 01:59:50 EDT, ten seconds before the second 01:00
        const from = Date.UTC(2026, 10, 1, 5, 59, 50);
        const ticks = timeTicks(from, from + 20_000, 10, "America/New_York");
        expect(ticks.interval).toEqual({ unit: "second", step: 2 });
        expect(ticks.values).toHaveLength(11);
        expect(gaps(ticks.values).every((gap) => gap === 2000)).toBe(true);
        // and inside its second pass
        const later = from + 30 * MINUTE;
        const inside = timeTicks(later, later + 20_000, 10, "America/New_York");
        expect(inside.values).toHaveLength(11);
        expect(gaps(inside.values).every((gap) => gap === 2000)).toBe(true);
    });
});

describe("weekStart (Issue #66)", () => {
    const zone = "America/New_York";
    // 2026-03-08 (a Sunday) is the day the clocks go forward in New York
    const from = Date.UTC(2026, 1, 20);
    const to = Date.UTC(2026, 2, 25);

    it("floors weeks on Sunday across a DST change, at the zone's midnight", () => {
        const { values, interval } = timeTicks(from, to, 5, zone, 7);
        expect(interval.unit).toBe("week");
        expect(values.map((value) => wall(value, zone))).toEqual([
            "Sun 2026-02-22 00:00",
            "Sun 2026-03-01 00:00",
            "Sun 2026-03-08 00:00",
            "Sun 2026-03-15 00:00",
            "Sun 2026-03-22 00:00",
        ]);
        // the week the clocks go forward is an hour short
        expect(gaps(values)).toEqual([
            7 * DAY,
            7 * DAY,
            7 * DAY - HOUR,
            7 * DAY,
        ]);
    });

    it("keeps Monday by default, and any ISO day when asked", () => {
        expect(
            timeTicks(from, to, 5, zone).values.map((value) =>
                wall(value, zone).slice(0, 3),
            ),
        ).toEqual(["Mon", "Mon", "Mon", "Mon", "Mon"]);
        expect(
            new Set(
                timeTicks(from, to, 5, zone, 3).values.map((value) =>
                    wall(value, zone).slice(0, 3),
                ),
            ),
        ).toEqual(new Set(["Wed"]));
    });

    it("a nice time scale widens to its weeks' first days", () => {
        const scale = createTimeScale({
            domain: [Date.UTC(2026, 2, 4, 12), Date.UTC(2026, 2, 26, 12)],
            range: [0, 400],
            timeZone: zone,
            weekStart: 7,
        }).nice(4);
        expect(scale.weekStart).toBe(7);
        expect(scale.domain.map((value) => wall(value, zone))).toEqual([
            "Sun 2026-03-01 00:00",
            "Sun 2026-03-29 00:00",
        ]);
        expect(
            wall(
                timeIntervalBounds(
                    Date.UTC(2026, 2, 10),
                    { unit: "week", step: 1 },
                    zone,
                    7,
                )[0],
                zone,
            ),
        ).toBe("Sun 2026-03-08 00:00");
    });
});
