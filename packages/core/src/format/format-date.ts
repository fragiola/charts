import type { TimeUnit } from "../tick/time-ticks.ts";
import type { FormatOptions } from "./format-options.ts";
import { intlFormatters } from "./intl-formatters.ts";

export interface DateFormatOptions extends FormatOptions {
    /** how fine the date is written: down to this unit (default `"minute"`) */
    readonly unit?: TimeUnit;
}

const DAY = { year: "numeric", month: "short", day: "numeric" } as const;
const MINUTE = { ...DAY, hour: "numeric", minute: "2-digit" } as const;
const SECOND = { ...MINUTE, second: "2-digit" } as const;

const FORMATS: Record<TimeUnit, Intl.DateTimeFormatOptions> = {
    year: { year: "numeric" },
    month: { year: "numeric", month: "short" },
    week: DAY,
    day: DAY,
    hour: MINUTE,
    minute: MINUTE,
    second: SECOND,
    millisecond: { ...SECOND, fractionalSecondDigits: 3 },
};

/**
 * An instant (epoch ms) as a tooltip or a data table shows it: the whole date down to `unit`,
 * written by `Intl.DateTimeFormat` in the locale and the zone. A value that is not a number (a
 * gap) is an empty string.
 */
export function formatDate(
    value: number,
    options: DateFormatOptions = {},
): string {
    if (!Number.isFinite(value)) return "";
    return intlFormatters
        .dateTime(options, FORMATS[options.unit ?? "minute"])
        .format(value);
}
