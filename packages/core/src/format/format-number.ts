import type { FormatOptions, NumberNotation } from "./format-options.ts";
import { intlFormatters } from "./intl-formatters.ts";

export interface NumberFormatOptions extends Pick<FormatOptions, "locale"> {
    /** default `"standard"` */
    readonly notation?: NumberNotation;
    /** default 3 (1 for `"compact"` and `"percent"`) */
    readonly maximumFractionDigits?: number;
}

/**
 * A value as a tooltip or a data table shows it: written by `Intl.NumberFormat` in the locale,
 * in full, shortened (`"compact"`: `1.2M`) or as a share (`"percent"`: `0.256` is `25.6%`). A
 * value that is not a number (a gap) is an empty string.
 */
export function formatNumber(
    value: number,
    options: NumberFormatOptions = {},
): string {
    if (Number.isNaN(value)) return "";
    const notation = options.notation ?? "standard";
    return intlFormatters
        .number(options.locale, {
            ...(notation === "compact" ? { notation } : {}),
            ...(notation === "percent" ? { style: "percent" } : {}),
            maximumFractionDigits:
                options.maximumFractionDigits ??
                (notation === "standard" ? 3 : 1),
        })
        .format(value);
}
