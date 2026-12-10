---
"@fragiola/charts-svelte": minor
---

`@fragiola/charts-svelte` reaches the React package's parity: `Chart.DataTable`,
`Chart.DataTableHeader` and `Chart.DataTableSort` (multi-series, sortable with `bind:sort` or
`sort` and `onsortchange`, virtualised, the `header` and `children` snippets, `header={null}` for
no header row, a caption as a string or a snippet, the default structure written by the root's
`format`), and the opt-in entries `/canvas` (`ChartCanvas`, `ChartCrosshairCanvas`,
`ChartMarksCanvas`), `/webgl` (`ChartWebgl`, `ChartMarksWebgl`), `/worker` (`ChartWorkerCanvas`)
and `/format` (`chartFormat`, `ChartAxisTickLabels`), each re-exporting its core entry. A painter
part hands its painter to `bind:painter`. A worker script importing `/worker` is bundled with the
Svelte plugin in Vite's `worker.plugins`.
