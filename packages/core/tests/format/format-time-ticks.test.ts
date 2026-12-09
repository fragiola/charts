// The multi-level time tick format, in several locales and zones, across DST changes. Every
// string is `Intl`'s; the tests read them with plain spaces (`Intl` writes narrow and
// non-breaking ones).
import { describe, expect, it } from "vitest";
import { formatTimeTicks } from "../../src/format/format-time-ticks.ts";
import { timeTicks } from "../../src/tick/time-ticks.ts";

const plain = (text: string) => text.replace(/[  ]/g, " ");
const linesOf = (
    values: readonly number[],
    interval: Parameters<typeof formatTimeTicks>[1],
    options: Parameters<typeof formatTimeTicks>[2],
) =>
    formatTimeTicks(values, interval, options).map((label) =>
        label.lines.map(plain),
    );

const HOUR = 3_600_000;

describe("formatTimeTicks", () => {
    it("says the day once under the hours, and again where it changes", () => {
        // every six hours from noon on March 7 to midnight on March 9, in New York: the clocks
        // go forward on March 8 at 02:00
        const { values, interval } = timeTicks(
            Date.UTC(2026, 2, 7, 17),
            Date.UTC(2026, 2, 9, 4),
            6,
            "America/New_York",
        );
        expect(interval).toEqual({ unit: "hour", step: 6 });
        expect(
            linesOf(values, interval, {
                locale: "en-US",
                timeZone: "America/New_York",
            }),
        ).toEqual([
            ["12:00 PM", "Mar 7"],
            ["6:00 PM"],
            ["12:00 AM", "Mar 8"],
            ["6:00 AM"],
            ["12:00 PM"],
            ["6:00 PM"],
            ["12:00 AM", "Mar 9"],
        ]);
        expect(formatTimeTicks(values, interval)[2]?.value).toBe(values[2]);
    });

    it("follows the wall clock over the hour the clocks skip (New York, spring)", () => {
        const { values, interval } = timeTicks(
            Date.UTC(2026, 2, 8, 5),
            Date.UTC(2026, 2, 8, 9),
            5,
            "America/New_York",
        );
        expect(interval).toEqual({ unit: "hour", step: 1 });
        // 02:00 does not exist that night
        expect(
            linesOf(values, interval, {
                locale: "en-US",
                timeZone: "America/New_York",
            }),
        ).toEqual([
            ["12:00 AM", "Mar 8"],
            ["1:00 AM"],
            ["3:00 AM"],
            ["4:00 AM"],
            ["5:00 AM"],
        ]);
        // the same instants on São Paulo's clock (no DST), in Portuguese
        expect(
            linesOf(values, interval, {
                locale: "pt-BR",
                timeZone: "America/Sao_Paulo",
            }),
        ).toEqual([
            ["2:00", "8 de mar."],
            ["3:00"],
            ["4:00"],
            ["5:00"],
            ["6:00"],
        ]);
        // and on Tokyo's, in Japanese
        expect(
            linesOf(values, interval, {
                locale: "ja-JP",
                timeZone: "Asia/Tokyo",
            }),
        ).toEqual([
            ["14:00", "3月8日"],
            ["15:00"],
            ["16:00"],
            ["17:00"],
            ["18:00"],
        ]);
    });

    it("writes the hour the clocks repeat twice (Berlin, autumn)", () => {
        const { values, interval } = timeTicks(
            Date.UTC(2026, 9, 24, 23),
            Date.UTC(2026, 9, 25, 3),
            5,
            "Europe/Berlin",
        );
        expect(values).toHaveLength(5);
        expect(
            linesOf(values, interval, {
                locale: "de-DE",
                timeZone: "Europe/Berlin",
            }),
        ).toEqual([
            ["1:00", "25. Okt."],
            ["2:00"],
            ["2:00"],
            ["3:00"],
            ["4:00"],
        ]);
        // in UTC the same ticks are an hour apart with no repeat, and start the day before
        expect(
            linesOf(values, interval, { locale: "de-DE", timeZone: "UTC" }),
        ).toEqual([
            ["23:00", "24. Okt."],
            ["0:00", "25. Okt."],
            ["1:00"],
            ["2:00"],
            ["3:00"],
        ]);
    });

    it("days under their month and year", () => {
        const { values, interval } = timeTicks(
            Date.UTC(2026, 1, 27, 5),
            Date.UTC(2026, 2, 2, 5),
            4,
            "America/New_York",
        );
        expect(interval).toEqual({ unit: "day", step: 1 });
        const options = { timeZone: "America/New_York" } as const;
        expect(
            linesOf(values, interval, { ...options, locale: "en-US" }),
        ).toEqual([["27", "Feb 2026"], ["28"], ["1", "Mar 2026"], ["2"]]);
        expect(
            linesOf(values, interval, { ...options, locale: "pt-BR" }),
        ).toEqual([
            ["27", "fev. de 2026"],
            ["28"],
            ["1", "mar. de 2026"],
            ["2"],
        ]);
        expect(
            linesOf(values, interval, { ...options, locale: "ja-JP" }),
        ).toEqual([
            ["27日", "2026年2月"],
            ["28日"],
            ["1日", "2026年3月"],
            ["2日"],
        ]);
    });

    it("months under their year, on the zone's calendar", () => {
        const months = [
            Date.UTC(2025, 10, 1),
            Date.UTC(2025, 11, 1),
            Date.UTC(2026, 0, 1),
            Date.UTC(2026, 1, 1),
        ];
        const interval = { unit: "month", step: 1 } as const;
        expect(
            linesOf(months, interval, { locale: "en-US", timeZone: "UTC" }),
        ).toEqual([["Nov", "2025"], ["Dec"], ["Jan", "2026"], ["Feb"]]);
        expect(
            linesOf(months, interval, { locale: "de-DE", timeZone: "UTC" }),
        ).toEqual([["Nov", "2025"], ["Dez"], ["Jan", "2026"], ["Feb"]]);
        // midnight UTC on the first is still the month before in New York
        expect(
            linesOf(months, interval, {
                locale: "en-US",
                timeZone: "America/New_York",
            }),
        ).toEqual([["Oct", "2025"], ["Nov"], ["Dec"], ["Jan", "2026"]]);
    });

    it("years alone, seconds under their day, milliseconds under their minute", () => {
        expect(
            linesOf(
                [Date.UTC(2025, 0, 1), Date.UTC(2026, 0, 1)],
                { unit: "year", step: 1 },
                { locale: "en-US", timeZone: "UTC" },
            ),
        ).toEqual([["2025"], ["2026"]]);
        const start = Date.UTC(2026, 2, 8, 6, 59, 59);
        expect(
            linesOf(
                [start, start + 1000],
                { unit: "second", step: 1 },
                { locale: "en-US", timeZone: "UTC" },
            ),
        ).toEqual([["6:59:59 AM", "Mar 8"], ["7:00:00 AM"]]);
        expect(
            linesOf(
                [start + 750, start + 1000],
                { unit: "millisecond", step: 250 },
                { locale: "pt-BR", timeZone: "UTC" },
            ),
        ).toEqual([
            ["59:59,750", "8 de mar., 6:59"],
            ["00:00,000", "8 de mar., 7:00"],
        ]);
    });

    it("uses the runtime's zone when none is given (the tests run in New York)", () => {
        const noon = Date.UTC(2026, 6, 1, 16);
        const interval = { unit: "hour", step: 1 } as const;
        const expected = [["12:00 PM", "Jul 1"], ["1:00 PM"]];
        expect(
            linesOf([noon, noon + HOUR], interval, { locale: "en-US" }),
        ).toEqual(expected);
        expect(
            linesOf([noon, noon + HOUR], interval, {
                locale: "en-US",
                timeZone: "local",
            }),
        ).toEqual(expected);
    });

    it("has no ticks to label", () => {
        expect(formatTimeTicks([], { unit: "day", step: 1 })).toEqual([]);
    });
});
