// The formats of single values, for tooltips and the data table.
import { describe, expect, it } from "vitest";
import { formatDate } from "../../src/format/format-date.ts";
import { formatNumber } from "../../src/format/format-number.ts";

const plain = (text: string) => text.replace(/[  ]/g, " ");

describe("formatNumber", () => {
    it("writes a value in the locale, with up to three fraction digits", () => {
        expect(formatNumber(1234.5678, { locale: "en-US" })).toBe("1,234.568");
        expect(formatNumber(1234.5678, { locale: "pt-BR" })).toBe("1.234,568");
        expect(formatNumber(1234.5678, { locale: "de-DE" })).toBe("1.234,568");
        expect(formatNumber(42, { locale: "ja-JP" })).toBe("42");
        expect(
            formatNumber(1234.5678, {
                locale: "en-US",
                maximumFractionDigits: 0,
            }),
        ).toBe("1,235");
    });

    it("shortens and writes shares", () => {
        expect(
            formatNumber(1_234_567, { locale: "en-US", notation: "compact" }),
        ).toBe("1.2M");
        expect(
            plain(
                formatNumber(1_234_567, {
                    locale: "pt-BR",
                    notation: "compact",
                }),
            ),
        ).toBe("1,2 mi");
        expect(
            formatNumber(0.256, { locale: "en-US", notation: "percent" }),
        ).toBe("25.6%");
        expect(
            plain(
                formatNumber(0.256, { locale: "de-DE", notation: "percent" }),
            ),
        ).toBe("25,6 %");
    });

    it("is empty for a gap", () => {
        expect(formatNumber(Number.NaN, { locale: "en-US" })).toBe("");
    });
});

describe("formatDate", () => {
    // 2026-03-08 06:30:15.250 UTC: 01:30 in New York (before the clocks go forward)
    const at = Date.UTC(2026, 2, 8, 6, 30, 15, 250);

    it("writes the whole date down to a unit, in the locale and the zone", () => {
        const newYork = { locale: "en-US", timeZone: "America/New_York" };
        expect(plain(formatDate(at, newYork))).toBe("Mar 8, 2026, 1:30 AM");
        expect(formatDate(at, { ...newYork, unit: "day" })).toBe("Mar 8, 2026");
        expect(formatDate(at, { ...newYork, unit: "week" })).toBe(
            "Mar 8, 2026",
        );
        expect(formatDate(at, { ...newYork, unit: "month" })).toBe("Mar 2026");
        expect(formatDate(at, { ...newYork, unit: "year" })).toBe("2026");
        expect(plain(formatDate(at, { ...newYork, unit: "second" }))).toBe(
            "Mar 8, 2026, 1:30:15 AM",
        );
        expect(plain(formatDate(at, { ...newYork, unit: "millisecond" }))).toBe(
            "Mar 8, 2026, 1:30:15.250 AM",
        );
    });

    it("is another wall clock in another zone, other words in another locale", () => {
        expect(
            formatDate(at, { locale: "pt-BR", timeZone: "America/Sao_Paulo" }),
        ).toBe("8 de mar. de 2026, 3:30");
        expect(
            formatDate(at, { locale: "de-DE", timeZone: "Europe/Berlin" }),
        ).toBe("8. März 2026, 7:30");
        expect(
            formatDate(at, { locale: "ja-JP", timeZone: "Asia/Tokyo" }),
        ).toBe("2026年3月8日 15:30");
        // an hour later the clocks in New York have gone forward: 03:30, not 02:30
        expect(
            plain(
                formatDate(at + 3_600_000, {
                    locale: "en-US",
                    timeZone: "America/New_York",
                }),
            ),
        ).toBe("Mar 8, 2026, 3:30 AM");
    });

    it("uses the runtime's zone by default, and is empty for a gap", () => {
        expect(plain(formatDate(at, { locale: "en-US" }))).toBe(
            "Mar 8, 2026, 1:30 AM",
        );
        expect(formatDate(Number.NaN)).toBe("");
    });
});
