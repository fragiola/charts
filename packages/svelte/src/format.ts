// @fragiola/charts-svelte/format: the core's `Intl` formats, an opt-in entry mirroring
// `@fragiola/charts/format` (Fragiola core-and-adapters.md), so a Svelte app installs one
// package; and what renders them: `chartFormat` (the `format` of `Chart.Root`) and
// `ChartAxisTickLabels`. The main entry never imports it (tests/entries.test.ts).
export * from "@fragiola/charts/format";
export {
    type ChartAxisTickLabelsProps,
    default as ChartAxisTickLabels,
} from "./format/chart-axis-tick-labels.svelte";
export { type ChartFormatOptions, chartFormat } from "./format/chart-format.js";
