---
"@fragiola/charts": minor
"@fragiola/charts-react": minor
"@fragiola/charts-vue": minor
"@fragiola/charts-angular": minor
"@fragiola/charts-svelte": minor
---

Two-field series: a bar or an area series whose data has a `fields.base` column is drawn from `base` to its value (range areas and error bands, floating bars, column ranges and x-ranges). `SeriesSpec.base` names the column from rows; value axes span both values without forcing zero; `waterfallColumns` turns step values into floating bars. The hover target, the focus and selection records carry the point's `fields`, `pointValues` lists the `base`, `SeriesView.baseLine` and `Chart.Line edge="base"` draw the lower edge, `Chart.Bar` gains `base`, `fields` and `data-decreasing`, and the data table shows one column per field (`field` on its columns, cells and sort; `data-field`). A stacked series ignores its `base`.
