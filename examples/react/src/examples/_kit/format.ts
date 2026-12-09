// The examples' text for values: tick labels, tooltip values, table cells. The chart renders no
// text of its own, so every label is the app's, formatted with `Intl` in the app's locale.
import type { TimeInterval } from "@fragiola/charts-react";

const NUMBER = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });
const MONTH = new Intl.DateTimeFormat("en", {
    month: "short",
    timeZone: "UTC",
});
const DAY = new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeZone: "UTC",
});

/** A time tick's format, at the precision of the axis' tick interval. */
const TICKS: Record<TimeInterval["unit"], Intl.DateTimeFormat> = {
    millisecond: tick({ minute: "2-digit", second: "2-digit" }),
    second: tick({ hour: "2-digit", minute: "2-digit", second: "2-digit" }),
    minute: tick({ hour: "2-digit", minute: "2-digit" }),
    hour: tick({ day: "numeric", hour: "2-digit" }),
    day: tick({ month: "short", day: "numeric" }),
    week: tick({ month: "short", day: "numeric" }),
    month: tick({ month: "short" }),
    year: tick({ year: "numeric" }),
};

function tick(options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
    return new Intl.DateTimeFormat("en", {
        ...options,
        hourCycle: "h23",
        timeZone: "UTC",
    });
}

export const format = {
    number: (value: number): string => NUMBER.format(value),
    /** a day, in a tooltip, a sentence or a table cell */
    day: (value: number): string => DAY.format(value),
    /** a month of 2025 by its index (a band axis' category) */
    month: (index: number): string => MONTH.format(Date.UTC(2025, index, 1)),
    /** a time axis' tick, from the interval the axis chose */
    tick: (value: number, interval: TimeInterval | undefined): string =>
        TICKS[interval?.unit ?? "day"].format(value),
};
