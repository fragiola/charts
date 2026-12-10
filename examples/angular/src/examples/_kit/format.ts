// The examples' text for values: tick labels, tooltip values, table cells. The chart renders no
// text of its own, so every label is the app's, formatted with `Intl` in the app's locale.
import type { TimeInterval } from "@fragiola/charts-angular";

const NUMBER = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });
const MONTH = new Intl.DateTimeFormat("en", {
    month: "short",
    timeZone: "UTC",
});
const COMPACT = new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1,
});
const PERCENT = new Intl.NumberFormat("en", {
    style: "percent",
    maximumFractionDigits: 0,
});
const DAY = new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeZone: "UTC",
});
const INSTANT = new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
    hourCycle: "h23",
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
    /** a large count or value in little room: 1.2M, 300K */
    compact: (value: number): string => COMPACT.format(value),
    /** a share of a whole: 0.42 is 42% */
    percent: (value: number): string => PERCENT.format(value),
    /** a day and its time, to the minute */
    instant: (value: number): string => INSTANT.format(value),
    /** a day, in a tooltip, a sentence or a table cell */
    day: (value: number): string => DAY.format(value),
    /** a month of 2025 by its index (a band axis' category) */
    month: (index: number): string => MONTH.format(Date.UTC(2025, index, 1)),
    /** a time axis' tick, from the interval the axis chose */
    tick: (value: number, interval: TimeInterval | undefined): string =>
        TICKS[interval?.unit ?? "day"].format(value),
};
