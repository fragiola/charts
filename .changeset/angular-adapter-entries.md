---
"@fragiola/charts": minor
"@fragiola/charts-react": minor
"@fragiola/charts-angular": minor
---

`@fragiola/charts-angular` reaches the React package's parity: `[chartDataTable]`,
`[chartDataTableHeader]` and `[chartDataTableSort]` (multi-series, sortable with `[(sort)]`,
virtualised, the app's cells, header and caption as `chartDataTableRowTemplate`,
`chartDataTableHeaderTemplate` and `chartDataTableCaptionTemplate`, the default structure written
with the root's `format`), and the opt-in entries as ng-packagr secondary entries:
`@fragiola/charts-angular/canvas` (`[chartCanvas]`, `[chartCrosshairCanvas]`,
`[chartMarksCanvas]`), `/webgl` (`[chartWebgl]`, `[chartMarksWebgl]`), `/worker`
(`*chartWorkerCanvas`, structural: another engine renders the app's canvas again for another
worker) and `/format` (`chartFormat`, `[chartAxisTickLabels]`), each re-exporting its core entry.
A painter part's painter is its `painter` signal.
