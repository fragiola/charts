// The multi-level time tick format: each tick says its fine part (the hour, the day), and the
// coarse part it belongs to (the day, the month and year) is said once, where it changes.
// Written from the behaviour of Observable Plot's multi-line time format (read only, nothing
// copied); every word comes from `Intl.DateTimeFormat`.
import type { TimeInterval, TimeUnit } from "../tick/time-ticks.ts";
import type { FormatOptions } from "./format-options.ts";
import { intlFormatters } from "./intl-formatters.ts";

/** A time tick's label, as lines the app renders one under the other. */
export interface TimeTickLabel {
    /** the tick's instant (epoch ms) */
    readonly value: number;
    /**
     * the fine part, then the coarse part when this tick is the first or starts a new one (a
     * new day under the hours, a new year under the months)
     */
    readonly lines: readonly string[];
}

interface Levels {
    readonly fine: Intl.DateTimeFormatOptions;
    readonly coarse?: Intl.DateTimeFormatOptions;
}

const CLOCK = { hour: "numeric", minute: "2-digit" } as const;
const DATE = { month: "short", day: "numeric" } as const;
const MONTH = { month: "short", year: "numeric" } as const;

const LEVELS: Record<TimeUnit, Levels> = {
    millisecond: {
        fine: {
            minute: "2-digit",
            second: "2-digit",
            fractionalSecondDigits: 3,
        },
        coarse: { ...DATE, ...CLOCK },
    },
    second: { fine: { ...CLOCK, second: "2-digit" }, coarse: DATE },
    minute: { fine: CLOCK, coarse: DATE },
    hour: { fine: CLOCK, coarse: DATE },
    day: { fine: { day: "numeric" }, coarse: MONTH },
    week: { fine: { day: "numeric" }, coarse: MONTH },
    month: { fine: { month: "short" }, coarse: { year: "numeric" } },
    year: { fine: { year: "numeric" } },
};

/**
 * The labels of a time axis' ticks (`AxisView.ticks` and its `interval`), in the locale and on
 * the wall clock of the zone. By interval: fractions of a second under their minute, clock times
 * under their day, days under their month and year, months under their year, years alone.
 */
export function formatTimeTicks(
    values: readonly number[],
    interval: TimeInterval,
    options: FormatOptions = {},
): TimeTickLabel[] {
    const levels = LEVELS[interval.unit];
    const fine = intlFormatters.dateTime(options, levels.fine);
    const coarse = levels.coarse
        ? intlFormatters.dateTime(options, levels.coarse)
        : undefined;
    let previous: string | undefined;
    return values.map((value) => {
        const lines = [fine.format(value)];
        const group = coarse?.format(value);
        if (group !== undefined && group !== previous) {
            lines.push(group);
            previous = group;
        }
        return { value, lines };
    });
}
