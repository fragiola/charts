---
"@fragiola/charts": minor
"@fragiola/charts-react": minor
---

Stacks. `stackSeries(columns, { offset, order })` piles columns index by index (`"diverging"` by default, `"none"`, `"expand"` for 100 %; `"series"` or `"reverse"` order; a missing value is a gap that adds nothing, a zero total stays at zero), and `seriesStacks(state, data, visibleOnly)` gives the stacks of a chart. The document gains a series' `stack`, `curve`, `connectGaps` and `orientation`, and an axis' `stackOffset`, `stackOrder`, `bandPadding`, `bandPaddingOuter`, `bandAlign` and `barGap`. `dataExtentOf` counts stacks by their layers and bars down to zero beside the other series of the axis, leaves values at or below zero out of a log axis' extent, and widens data with a single value (`widenDomain`). A log axis' `extent` or viewport that reaches zero is a validation issue.
