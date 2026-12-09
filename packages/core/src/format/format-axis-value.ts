import type { AxisView } from "../engine/engine-types.ts";
import type { TimeUnit } from "../tick/time-ticks.ts";
import { formatDate } from "./format-date.ts";
import { formatNumber } from "./format-number.ts";
import type { FormatOptions, NumberNotation } from "./format-options.ts";
import { intlFormatters } from "./intl-formatters.ts";

export interface AxisValueOptions extends FormatOptions {
    /** a band axis' categories (its descriptor's): a value is its category */
    readonly categories?: readonly string[];
    /** how a linear or a log axis' number is written (default `"standard"`) */
    readonly notation?: NumberNotation;
    /**
     * how fine a time axis' instant is written; default: as fine as the instant is (a midnight
     * of the zone is a day, a whole minute a minute, then seconds and milliseconds)
     */
    readonly unit?: TimeUnit;
}

const CLOCK = {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    fractionalSecondDigits: 3,
    hourCycle: "h23",
} as const;

/** The finest unit an instant has a part of, on a zone's wall clock. */
function unitOf(value: number, timeZone: string | undefined): TimeUnit {
    const clock = intlFormatters
        .dateTime(
            {
                locale: "en-US",
                ...(timeZone !== undefined ? { timeZone } : {}),
            },
            CLOCK,
        )
        .format(value);
    if (!clock.endsWith(".000")) return "millisecond";
    if (!clock.endsWith(":00.000")) return "second";
    return clock.startsWith("00:00") ? "day" : "minute";
}

/**
 * One value of an axis as a tooltip or a data table shows it, by the axis' scale: a band axis'
 * category (the app's own string), a time axis' instant as a whole date in the axis' zone
 * (`formatDate`), a linear or a log axis' number (`formatNumber`). A value that is not a number
 * (a gap) is an empty string.
 */
export function formatAxisValue(
    axis: AxisView,
    value: number,
    options: AxisValueOptions = {},
): string {
    if (!Number.isFinite(value)) return "";
    if (axis.scale.kind === "band") {
        return options.categories?.[Math.round(value)] ?? "";
    }
    if (axis.scale.kind === "time") {
        const timeZone = options.timeZone ?? axis.scale.timeZone;
        return formatDate(value, {
            ...options,
            timeZone,
            unit: options.unit ?? unitOf(value, timeZone),
        });
    }
    return formatNumber(value, options);
}
