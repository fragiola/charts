import type { FormatOptions, NumberNotation } from "./format-options.ts";
import { intlFormatters } from "./intl-formatters.ts";
import { tickFractionDigits } from "./tick-fraction-digits.ts";

export interface NumberTickOptions extends Pick<FormatOptions, "locale"> {
    /** default `"standard"` */
    readonly notation?: NumberNotation;
    /** the step between ticks; default: read from the values */
    readonly step?: number;
}

/** A difference of two ticks without the last bits of its floating point error. */
const tidy = (value: number) => Number(value.toPrecision(12));

/** The step of evenly spaced values; 0 when they are not (a log axis' ticks) or are under two. */
function stepOf(values: readonly number[]): number {
    let low = Number.POSITIVE_INFINITY;
    let high = 0;
    for (let i = 1; i < values.length; i++) {
        const difference = Math.abs(
            (values[i] as number) - (values[i - 1] as number),
        );
        if (difference < low) low = difference;
        if (difference > high) high = difference;
    }
    return high > 0 && high - low <= high * 1e-9 ? tidy(low) : 0;
}

/** Compact labels take up to three fraction digits (`1.25M`), more only to tell two ticks apart. */
const COMPACT_DIGITS = 3;
const MAX_COMPACT_DIGITS = 6;

/**
 * The labels of an axis' number ticks, one per value, written by `Intl.NumberFormat` with just
 * enough fraction digits to tell the ticks apart:
 *
 * - `"standard"`: the digits of the step, on every tick (`0.0`, `0.5`, `1.0`); ticks that are
 *   not evenly spaced (a log axis) each take their own (`0.01`, `0.1`, `1`, `10`);
 * - `"percent"`: the same, of the values as shares (`0.125` is `12.5%`);
 * - `"compact"`: shortened with the locale's units, with the digits each tick needs up to three
 *   (`1K`, `1.5K`, `1.25M`), and more only while two ticks read the same.
 */
export function formatNumberTicks(
    values: readonly number[],
    options: NumberTickOptions = {},
): string[] {
    const { locale, notation = "standard" } = options;
    if (notation === "compact") {
        const distinct = new Set(values).size;
        let labels: string[] = [];
        for (
            let digits = COMPACT_DIGITS;
            digits <= MAX_COMPACT_DIGITS;
            digits++
        ) {
            const formatter = intlFormatters.number(locale, {
                notation: "compact",
                maximumFractionDigits: digits,
            });
            labels = values.map((value) => formatter.format(value));
            if (new Set(labels).size === distinct) break;
        }
        return labels;
    }
    const scale = notation === "percent" ? 100 : 1;
    const style = notation === "percent" ? "percent" : "decimal";
    const step = options.step ?? stepOf(values);
    if (step > 0) {
        const digits = tickFractionDigits(tidy(step * scale));
        const formatter = intlFormatters.number(locale, {
            style,
            minimumFractionDigits: digits,
            maximumFractionDigits: digits,
        });
        return values.map((value) => formatter.format(value));
    }
    return values.map((value) =>
        intlFormatters
            .number(locale, {
                style,
                maximumFractionDigits: tickFractionDigits(tidy(value * scale)),
            })
            .format(value),
    );
}
