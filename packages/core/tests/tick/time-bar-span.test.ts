// The calendar interval of a bar on a time axis (Issue #66): `[floor(x), ceil(x))` on its zone's
// wall clock, whatever the length of the interval (a month, a DST day).
import { describe, expect, it } from "vitest";
import { timeBarSpan } from "../../src/tick/time-bar-span.ts";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const NEW_YORK = "America/New_York";

const iso = (at: number) => new Date(at).toISOString();

describe("timeBarSpan", () => {
    it("spans a month from its first to the next first, whatever its length", () => {
        const [start, end] = timeBarSpan(Date.UTC(2026, 1, 14, 9), "month");
        expect(iso(start)).toBe("2026-02-01T00:00:00.000Z");
        expect(iso(end)).toBe("2026-03-01T00:00:00.000Z");
        expect(end - start).toBe(28 * DAY);
        const [march0, march1] = timeBarSpan(Date.UTC(2026, 2, 1), "month");
        expect(march1 - march0).toBe(31 * DAY);
    });

    it("spans quarters and years on the calendar", () => {
        expect(timeBarSpan(Date.UTC(2026, 4, 20), "quarter").map(iso)).toEqual([
            "2026-04-01T00:00:00.000Z",
            "2026-07-01T00:00:00.000Z",
        ]);
        expect(timeBarSpan(Date.UTC(2024, 6, 1), "year").map(iso)).toEqual([
            "2024-01-01T00:00:00.000Z",
            "2025-01-01T00:00:00.000Z",
        ]);
        // December's next month is the next year's January
        expect(timeBarSpan(Date.UTC(2026, 11, 31), "month")[1]).toBe(
            Date.UTC(2027, 0, 1),
        );
    });

    it("spans a DST day in 23 or 25 hours, from midnight to midnight", () => {
        const spring = timeBarSpan(Date.UTC(2026, 2, 8, 17), "day", NEW_YORK);
        expect(spring.map(iso)).toEqual([
            "2026-03-08T05:00:00.000Z",
            "2026-03-09T04:00:00.000Z",
        ]);
        expect(spring[1] - spring[0]).toBe(23 * HOUR);
        const autumn = timeBarSpan(Date.UTC(2026, 10, 1, 17), "day", NEW_YORK);
        expect(autumn[1] - autumn[0]).toBe(25 * HOUR);
    });

    it("spans an hour of real time, the repeated hour too", () => {
        // 01:30 EDT and 01:30 EST, the two passes of the hour the clocks repeat
        const first = Date.UTC(2026, 10, 1, 5, 30);
        const second = Date.UTC(2026, 10, 1, 6, 30);
        expect(timeBarSpan(first, "hour", NEW_YORK)).toEqual([
            Date.UTC(2026, 10, 1, 5),
            Date.UTC(2026, 10, 1, 6),
        ]);
        expect(timeBarSpan(second, "hour", NEW_YORK)).toEqual([
            Date.UTC(2026, 10, 1, 6),
            Date.UTC(2026, 10, 1, 7),
        ]);
        expect(timeBarSpan(Date.UTC(2026, 0, 1, 3, 4, 5), "minute")).toEqual([
            Date.UTC(2026, 0, 1, 3, 4),
            Date.UTC(2026, 0, 1, 3, 5),
        ]);
        // a half-hour zone floors on its own hours
        expect(
            timeBarSpan(
                Date.UTC(2026, 0, 1, 3, 10),
                "hour",
                "Asia/Kolkata",
            ).map(iso),
        ).toEqual(["2026-01-01T02:30:00.000Z", "2026-01-01T03:30:00.000Z"]);
    });

    it("spans weeks from the first day asked, Monday by default", () => {
        // 2026-03-11 is a Wednesday
        const at = Date.UTC(2026, 2, 11, 12);
        expect(timeBarSpan(at, "week").map(iso)).toEqual([
            "2026-03-09T00:00:00.000Z",
            "2026-03-16T00:00:00.000Z",
        ]);
        const sunday = timeBarSpan(at, "week", NEW_YORK, 7);
        expect(sunday.map(iso)).toEqual([
            "2026-03-08T05:00:00.000Z",
            "2026-03-15T04:00:00.000Z",
        ]);
        expect(sunday[1] - sunday[0]).toBe(7 * DAY - HOUR);
    });

    it("has no interval for a missing value", () => {
        expect(timeBarSpan(Number.NaN, "day")).toEqual([
            Number.NaN,
            Number.NaN,
        ]);
    });
});
