---
"@fragiola/charts-angular": patch
---

Angular: `[chartDataTable]` renders a sort before the next task, as the root renders a change of
the chart (zoneless Angular would render it in a later one): right after a sort button's click,
the headers' `aria-sort`, the buttons' `data-sorted` and the rows already show the new order, as
in React and Vue.
