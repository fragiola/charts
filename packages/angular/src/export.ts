// @fragiola/charts-angular/export: the core's exports, an opt-in entry mirroring
// `@fragiola/charts/export` (Fragiola core-and-adapters.md), so an Angular app installs one
// package; and `injectChartExport`, which binds them to the enclosing root and the painters
// mounted in it. The main entry never imports it (tests/entries.test.ts).
export * from "@fragiola/charts/export";
export {
    type ChartExport,
    injectChartExport,
} from "./export/inject-chart-export.ts";
