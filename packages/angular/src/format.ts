// @fragiola/charts-angular/format: the core's `Intl` formats, an opt-in entry mirroring
// `@fragiola/charts/format` (Fragiola core-and-adapters.md), so an Angular app installs one
// package; and what renders them: `chartFormat` (the `format` of `[chartRoot]`) and
// `ChartAxisTickLabels`. The main entry never imports it (tests/entries.test.ts).
export * from "@fragiola/charts/format";
export { ChartAxisTickLabels } from "./format/chart-axis-tick-labels.ts";
export { type ChartFormatOptions, chartFormat } from "./format/chart-format.ts";
