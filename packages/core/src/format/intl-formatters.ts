// The `Intl` formatters, built once per locale and options and kept: constructing one costs far
// more than using it, and an axis asks for the same one on every frame.
import type { FormatOptions } from "./format-options.ts";

const numbers = new Map<string, Intl.NumberFormat>();
const dates = new Map<string, Intl.DateTimeFormat>();

const localeOf = (locale: FormatOptions["locale"]) =>
    locale === undefined
        ? undefined
        : typeof locale === "string"
          ? locale
          : [...locale];

export const intlFormatters = {
    number(
        locale: FormatOptions["locale"],
        options: Intl.NumberFormatOptions,
    ): Intl.NumberFormat {
        const key = `${String(locale ?? "")}|${JSON.stringify(options)}`;
        let formatter = numbers.get(key);
        if (!formatter) {
            formatter = new Intl.NumberFormat(localeOf(locale), options);
            numbers.set(key, formatter);
        }
        return formatter;
    },
    dateTime(
        { locale, timeZone }: FormatOptions,
        options: Intl.DateTimeFormatOptions,
    ): Intl.DateTimeFormat {
        const zone =
            timeZone === undefined || timeZone === "local"
                ? undefined
                : timeZone;
        const key = `${String(locale ?? "")}|${zone ?? ""}|${JSON.stringify(options)}`;
        let formatter = dates.get(key);
        if (!formatter) {
            formatter = new Intl.DateTimeFormat(localeOf(locale), {
                ...options,
                ...(zone !== undefined ? { timeZone: zone } : {}),
            });
            dates.set(key, formatter);
        }
        return formatter;
    },
};
