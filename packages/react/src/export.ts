// @fragiola/charts-react/export: the core's exports, an opt-in entry mirroring
// `@fragiola/charts/export` (Fragiola core-and-adapters.md), so a React app installs one package;
// and `useChartExport`, which binds them to the enclosing root and the painters mounted in it. The
// main entry never imports it (tests/export-entry.test.ts).
export * from "@fragiola/charts/export";
export {
    type ChartExport,
    useChartExport,
} from "./export/use-chart-export.ts";
