---
"@fragiola/charts": minor
"@fragiola/charts-react": minor
"@fragiola/charts-vue": minor
---

The data table's rules are in the core, so every adapter's `Chart.DataTable` shows the same table:
`chartDataTable` (its columns, the app's names for its x column, the sort it follows, what a sort
button asks for, a header's state, the join extended by appends and its rows). `ChartTableSort`,
`ChartDataTableRow` and `ChartDataTableCell` are now core types (still exported by
`@fragiola/charts-react`, which re-exports the core). The React data table uses them; its
behaviour is unchanged.
