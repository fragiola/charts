---
"@fragiola/charts": minor
"@fragiola/charts-react": minor
"@fragiola/charts-vue": minor
"@fragiola/charts-angular": minor
"@fragiola/charts-svelte": minor
---

The `"rule"` series kind: one segment per point, from its `fields.base` (or the value axis' zero) to its value, standing on x or, on a band y axis, sideways (`orientation`): lollipops, dumbbells and error bars. A rule takes no `stack`. `SeriesView` holds its value ends (`points`), its base ends (`base`) and its segments (`path`); its buffers are a polyline with breaks, so WebGL and the worker draw the stems. New core geometry `ruleSegments`, `rulePath` and `ChartRuleDatum`; `drawnPoints` takes an `end` (`"value"` or `"base"`). New parts in every adapter: `Chart.Rules` and `Chart.Rule` (a `path`, `data-charts-part="rule"`, a `cap` in pixels), and `Chart.Points end`; a rule series' default structure is its rules under its points. The canvas and worker painters draw stems, caps and heads from the tokens `cap`, `point-size` (the value end, none by default) and `base-point-size`; WebGL draws the stems and lists `rule-ends` in `get("unsupported")` when a cap or a head is asked for. Hover, keyboard navigation, the data table and `pointsInBrush` reach rule points in any stored order.
