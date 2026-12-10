---
"@fragiola/charts": minor
"@fragiola/charts-react": minor
"@fragiola/charts-vue": minor
"@fragiola/charts-angular": minor
"@fragiola/charts-svelte": minor
---

Streamgraphs and bump charts: `StackOffset` gains `"silhouette"` (each index centred on zero) and `"wiggle"` (a baseline that moves for the least weighted slope), and `StackOrder` gains `"inside-out"` (the largest series in the middle), in `stackSeries`, the document's `stackOffset` and `stackOrder` and `axis.set`. A `"silhouette"` or `"wiggle"` stack's value axis spans its layers only, without zero; a stack on a log axis is still refused. New core transform `rankColumns(columns, { order, ties })` (with `RankOptions`, `RankedColumn` and `VALUE_FIELD`): each series' rank per index as `y`, the value it was ranked by in `fields.value`, which `pointValues` lists (the tooltip's `data-field="value"`) and the data table shows as a column.
