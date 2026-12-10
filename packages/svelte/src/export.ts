// @fragiola/charts-svelte/export: the core's exports, an opt-in entry mirroring
// `@fragiola/charts/export` (Fragiola core-and-adapters.md), so a Svelte app installs one
// package; and `useChartExport`, which binds them to the enclosing root and the painters mounted
// in it. The main entry never imports it (tests/entries.test.ts).
export * from "@fragiola/charts/export";
export {
    type ChartExport,
    useChartExport,
} from "./export/use-chart-export.js";
