// @fragiola/charts/format: tick, tooltip and data table formats through `Intl`, an opt-in entry.
// The main entry never imports it (tests/format/entry.test.ts): a chart computes values, and an
// app that writes its own labels ships none of this. Every character these return is `Intl`'s,
// in the app's locale and the chart's time zone: no word is the library's.

export {
    type AxisTickLabel,
    type AxisTickOptions,
    formatAxisTicks,
} from "./format/format-axis-ticks.ts";
export {
    type AxisValueOptions,
    formatAxisValue,
} from "./format/format-axis-value.ts";
export { type DateFormatOptions, formatDate } from "./format/format-date.ts";
export {
    formatNumber,
    type NumberFormatOptions,
} from "./format/format-number.ts";
export {
    formatNumberTicks,
    type NumberTickOptions,
} from "./format/format-number-ticks.ts";
export type { FormatOptions, NumberNotation } from "./format/format-options.ts";
export {
    formatTimeTicks,
    type TimeTickLabel,
} from "./format/format-time-ticks.ts";
export { tickFractionDigits } from "./format/tick-fraction-digits.ts";
