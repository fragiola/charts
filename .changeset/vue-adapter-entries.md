---
"@fragiola/charts": minor
"@fragiola/charts-react": minor
"@fragiola/charts-vue": minor
---

`@fragiola/charts-vue` reaches the React package's parity: `Chart.DataTable`, `Chart.DataTableHeader`
and `Chart.DataTableSort` (multi-series, sortable with `v-model:sort`, virtualised, the
`#header` and `#caption` slots, the default structure written by the root's `format`), and the
opt-in entries `/canvas` (`ChartCanvas`, `ChartCrosshairCanvas`, `ChartMarksCanvas`), `/webgl`
(`ChartWebgl`, `ChartMarksWebgl`), `/worker` (`ChartWorkerCanvas`) and `/format` (`chartFormat`,
`ChartAxisTickLabels`), each re-exporting its core entry. A painter part hands its painter to
`painter-ref`, a function or a ref (`ChartPainterRef`).
