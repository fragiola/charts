// Constructing an `Intl` formatter is slow: each is built once per locale, zone and options, and
// reused by every call after. The test counts constructions (a count of work, not a time).
import { afterEach, describe, expect, it, vi } from "vitest";
import { formatDate } from "../../src/format/format-date.ts";
import { formatNumber } from "../../src/format/format-number.ts";
import { formatNumberTicks } from "../../src/format/format-number-ticks.ts";
import { formatTimeTicks } from "../../src/format/format-time-ticks.ts";

afterEach(() => {
    vi.restoreAllMocks();
});

describe("the Intl formatters are cached", () => {
    it("builds one number formatter per locale and precision, whatever the calls", () => {
        const built = vi.spyOn(Intl, "NumberFormat");
        const ticks = [0, 0.5, 1, 1.5];
        for (let frame = 0; frame < 50; frame++) {
            formatNumberTicks(ticks, { locale: "fr-CA" });
            formatNumber(frame, { locale: "fr-CA" });
        }
        // one for the ticks (one fraction digit), one for the values (up to three)
        expect(built).toHaveBeenCalledTimes(2);
        formatNumberTicks([0, 0.25, 0.5], { locale: "fr-CA" });
        expect(built).toHaveBeenCalledTimes(3);
        formatNumberTicks(ticks, { locale: "fr-CH" });
        expect(built).toHaveBeenCalledTimes(4);
        formatNumberTicks(ticks, { locale: ["fr-CA"] });
        expect(built).toHaveBeenCalledTimes(4);
    });

    it("builds a time axis' two formatters once per locale and zone", () => {
        const built = vi.spyOn(Intl, "DateTimeFormat");
        const hours = Array.from(
            { length: 24 },
            (_, hour) => Date.UTC(2026, 5, 1) + hour * 3_600_000,
        );
        const interval = { unit: "hour", step: 1 } as const;
        const options = { locale: "fr-CA", timeZone: "America/Toronto" };
        for (let frame = 0; frame < 50; frame++) {
            formatTimeTicks(hours, interval, options);
        }
        // the clock time and the day, for 1200 labels
        expect(built).toHaveBeenCalledTimes(2);
        // minutes are written like hours: nothing new
        formatTimeTicks(hours, { unit: "minute", step: 30 }, options);
        expect(built).toHaveBeenCalledTimes(2);
        // another zone is another pair; a tooltip's date another one
        formatTimeTicks(hours, interval, { ...options, timeZone: "UTC" });
        expect(built).toHaveBeenCalledTimes(4);
        formatDate(hours[0] as number, options);
        formatDate(hours[1] as number, options);
        expect(built).toHaveBeenCalledTimes(5);
    });
});
