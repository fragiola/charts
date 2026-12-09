// @fragiola/charts-react/format: the core's `Intl` formats, an opt-in entry mirroring
// `@fragiola/charts/format` (Fragiola core-and-adapters.md), so a React app installs one package;
// and what renders them: `chartFormat` (the `format` of `Chart.Root`) and `ChartAxisTickLabels`.
// The main entry never imports it (tests/format-entry.test.ts).
export * from "@fragiola/charts/format";
export {
    ChartAxisTickLabels,
    type ChartAxisTickLabelsProps,
} from "./format/chart-axis-tick-labels.tsx";
export { type ChartFormatOptions, chartFormat } from "./format/chart-format.ts";
