---
"@fragiola/charts": patch
"@fragiola/charts-react": patch
"@fragiola/charts-vue": patch
"@fragiola/charts-angular": patch
"@fragiola/charts-svelte": patch
---

Fixes from the review of the cartesian types: a downsampled range area whose base breaks where its top does not (or the other way round) fills one shape per stretch both edges have, instead of a wedge across the gap; a range's missing base breaks its fill even with `connectGaps`, as WebGL draws it; a rule series makes its segments' buffers only when a painter reads them, so an append drawn in SVG or on a canvas lays out nothing; the data table adds a column only for the fields a series shows (a range's `base`, a bubble's `size`, a ranked series' `value`, the fields the tooltip writes), never for an OHLC's `open`, `high` and `low`, a bin's `x1` or an app's own fields. Arrows walk a horizontal bar on a value y axis upwards (Up is next), in screen order, as they walk every series laid along y.
