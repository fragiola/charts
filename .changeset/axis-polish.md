---
"@fragiola/charts": minor
"@fragiola/charts-react": minor
"@fragiola/charts-vue": minor
"@fragiola/charts-angular": minor
"@fragiola/charts-svelte": minor
---

Axis polish. `AxisDescriptor.alignTicks` (an axis id) puts a linear axis' ticks on another linear axis' gridlines: the other axis is built first, then this one's unzoomed domain widens to as many ticks on a round step (1, 2, 2.5 or 5 × 10ⁿ) that covers its data; a zoomed aligned axis is its own (an unzoomed one follows the other axis' zoomed ticks), and `nice` is not read on it. Validation refuses a missing axis, another dimension, a scale that is not linear, or a loop; `axis.remove` is refused while another axis aligns on it.

`ChartDocument.weekStart` (`WeekStart`, ISO 8601: 1 Monday, the default, to 7 Sunday) with an axis override (`AxisDescriptor.weekStart`) sets the day weekly ticks fall on, in the axis' zone; `chart.set` takes and answers it beside `timeZone` (its result gains `weekStart`). `timeTicks` and `timeIntervalBounds` take an optional `weekStart`, and `TimeScale` carries one (`createTimeScale({ weekStart })`; optional in the type, read as 1 when absent).

`AxisDescriptor.barInterval` (`BarInterval`: `"minute"`, `"hour"`, `"day"`, `"week"`, `"month"`, `"quarter"` or `"year"`, valid on a time axis only) puts bar series on a time axis: each bar spans the calendar interval its `x` is in (`timeBarSpan`, a new export: `[floor(x), ceil(x))` on the axis' zone, so months differ in width and a DST day is 23 or 25 hours wide), laid out as a band axis' bars (`bandPadding`, `barGap`, `barMode`; floating bars and rules too), and the axis' extent reaches the end of the last interval. `BandLayout.bandwidth` may be a function of the index. Such a bar is joined by its x, not its index: the hover points, the tooltip's `pointValues(...).along`, the data table (`byIndex: false`), CSV export, the keyboard walk and `pointsInBrush`. `AxisView.barInterval` and `SeriesView.barInterval` name the interval. A zoom or a pan stays a transform: the rectangles are laid out once. A horizontal bar is inferred when its y axis is a time axis with a `barInterval` and its x axis is not; a band axis places bars first (a band y over a time x with an interval stays horizontal).
