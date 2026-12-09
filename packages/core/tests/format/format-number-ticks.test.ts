import { describe, expect, it } from "vitest";
import { formatNumberTicks } from "../../src/format/format-number-ticks.ts";
import { tickFractionDigits } from "../../src/format/tick-fraction-digits.ts";
import { linearTicks } from "../../src/tick/linear-ticks.ts";

describe("tickFractionDigits", () => {
    it("is the digits that write a step exactly", () => {
        expect(tickFractionDigits(1)).toBe(0);
        expect(tickFractionDigits(500)).toBe(0);
        expect(tickFractionDigits(0.5)).toBe(1);
        expect(tickFractionDigits(0.25)).toBe(2);
        expect(tickFractionDigits(0.001)).toBe(3);
        expect(tickFractionDigits(2e-7)).toBe(7);
        expect(tickFractionDigits(1e50)).toBe(0);
        expect(tickFractionDigits(-0.02)).toBe(2);
    });

    it("is 0 for no step, and never over 20", () => {
        expect(tickFractionDigits(0)).toBe(0);
        expect(tickFractionDigits(Number.NaN)).toBe(0);
        expect(tickFractionDigits(Number.POSITIVE_INFINITY)).toBe(0);
        expect(tickFractionDigits(1e-30)).toBe(20);
    });
});

describe("formatNumberTicks", () => {
    it("writes every tick with the digits of the step, in the locale", () => {
        const ticks = linearTicks(0, 2, 4);
        expect(ticks).toEqual([0, 0.5, 1, 1.5, 2]);
        expect(formatNumberTicks(ticks, { locale: "en-US" })).toEqual([
            "0.0",
            "0.5",
            "1.0",
            "1.5",
            "2.0",
        ]);
        expect(formatNumberTicks(ticks, { locale: "pt-BR" })).toEqual([
            "0,0",
            "0,5",
            "1,0",
            "1,5",
            "2,0",
        ]);
        expect(formatNumberTicks(ticks, { locale: "de-DE" })).toEqual([
            "0,0",
            "0,5",
            "1,0",
            "1,5",
            "2,0",
        ]);
    });

    it("groups thousands as the locale does, with no fraction for whole steps", () => {
        const ticks = [0, 2500, 5000, 7500, 10_000];
        expect(formatNumberTicks(ticks, { locale: "en-US" })).toEqual([
            "0",
            "2,500",
            "5,000",
            "7,500",
            "10,000",
        ]);
        expect(formatNumberTicks(ticks, { locale: "de-DE" })).toEqual([
            "0",
            "2.500",
            "5.000",
            "7.500",
            "10.000",
        ]);
        expect(formatNumberTicks(ticks, { locale: "ja-JP" })).toEqual([
            "0",
            "2,500",
            "5,000",
            "7,500",
            "10,000",
        ]);
    });

    it("tells ticks a small step apart, without floating point noise", () => {
        // 0.1 × 3 is 0.30000000000000004: the step read from the values is still 0.1
        expect(
            formatNumberTicks([0.1, 0.2, 0.1 * 3, 0.4], { locale: "en-US" }),
        ).toEqual(["0.1", "0.2", "0.3", "0.4"]);
        expect(
            formatNumberTicks([0.001, 0.00125, 0.0015, 0.00175, 0.002], {
                locale: "en-US",
            }),
        ).toEqual(["0.00100", "0.00125", "0.00150", "0.00175", "0.00200"]);
        expect(
            formatNumberTicks([1, 2, 3], { locale: "en-US", step: 0.5 }),
        ).toEqual(["1.0", "2.0", "3.0"]);
    });

    it("gives ticks that are not evenly spaced their own digits (a log axis)", () => {
        expect(
            formatNumberTicks([0.01, 0.1, 1, 10, 100], { locale: "en-US" }),
        ).toEqual(["0.01", "0.1", "1", "10", "100"]);
        expect(formatNumberTicks([0.25], { locale: "pt-BR" })).toEqual([
            "0,25",
        ]);
        expect(formatNumberTicks([], { locale: "en-US" })).toEqual([]);
    });

    it("percent: shares, at the precision of the step", () => {
        expect(
            formatNumberTicks([0, 0.25, 0.5, 0.75, 1], {
                locale: "en-US",
                notation: "percent",
            }),
        ).toEqual(["0%", "25%", "50%", "75%", "100%"]);
        expect(
            formatNumberTicks([0, 0.125, 0.25], {
                locale: "en-US",
                notation: "percent",
            }),
        ).toEqual(["0.0%", "12.5%", "25.0%"]);
        // the percent sign and its spacing are the locale's
        expect(
            formatNumberTicks([0, 0.5, 1], {
                locale: "de-DE",
                notation: "percent",
            }),
        ).toEqual(["0 %", "50 %", "100 %"]);
    });

    it("compact: the digits each tick needs, and more only to tell two ticks apart", () => {
        expect(
            formatNumberTicks([0, 1000, 2000, 3000], {
                locale: "en-US",
                notation: "compact",
            }),
        ).toEqual(["0", "1K", "2K", "3K"]);
        expect(
            formatNumberTicks([1000, 1500, 2000, 2500], {
                locale: "en-US",
                notation: "compact",
            }),
        ).toEqual(["1K", "1.5K", "2K", "2.5K"]);
        expect(
            formatNumberTicks([1_000_000, 1_250_000, 1_500_000], {
                locale: "en-US",
                notation: "compact",
            }),
        ).toEqual(["1M", "1.25M", "1.5M"]);
        expect(
            formatNumberTicks([1_000_000, 1_000_500, 1_001_000], {
                locale: "en-US",
                notation: "compact",
            }),
        ).toEqual(["1M", "1.0005M", "1.001M"]);
        // the unit is the locale's: ten thousands in Japanese, words in Portuguese
        expect(
            formatNumberTicks([10_000, 20_000], {
                locale: "ja-JP",
                notation: "compact",
            }),
        ).toEqual(["1万", "2万"]);
        expect(
            formatNumberTicks([1000, 2000], {
                locale: "pt-BR",
                notation: "compact",
            }),
        ).toEqual(["1 mil", "2 mil"]);
    });
});
