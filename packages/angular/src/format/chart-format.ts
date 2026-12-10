import {
    type AxisValueOptions,
    formatAxisTicks,
    formatAxisValue,
    type NumberNotation,
} from "@fragiola/charts/format";
import type { ChartFormat } from "@fragiola/charts-angular";

export interface ChartFormatOptions {
    /** a BCP 47 tag or a list of them (default: the runtime's locale) */
    readonly locale?: string | readonly string[];
    /**
     * the zone a time axis' dates are written in (default: the axis' own, the chart's; a chart
     * with none is in the runtime's zone)
     */
    readonly timeZone?: string;
    /** how a linear or a log axis' numbers are written (default `"standard"`) */
    readonly notation?: NumberNotation;
}

/**
 * The `format` of `[chartRoot]`: every value its default parts write (an axis' tick labels, a
 * tooltip's values, the data table's cells) formatted by `Intl` in the app's locale and the
 * chart's time zone. Numbers at the precision of their tick step, dates as fine as they are, a
 * band axis' categories as the document names them. Make it once (a field, or at module level):
 *
 * ```ts
 * import { chartFormat } from "@fragiola/charts-angular/format";
 *
 * readonly format = chartFormat({ locale: "pt-BR" });
 * // <div chartRoot [rows]="rows" [series]="series" [format]="format">...</div>
 * ```
 */
export function chartFormat(options: ChartFormatOptions = {}): ChartFormat {
    const given: AxisValueOptions = {
        ...(options.locale !== undefined ? { locale: options.locale } : {}),
        ...(options.timeZone !== undefined
            ? { timeZone: options.timeZone }
            : {}),
        ...(options.notation !== undefined
            ? { notation: options.notation }
            : {}),
    };
    const format: ChartFormat = {
        ticks: (axis, own) => formatAxisTicks(axis, { ...own, ...given }),
        value: (axis, value, own) =>
            formatAxisValue(axis, value, { ...own, ...given }),
    };
    return Object.freeze(format);
}
