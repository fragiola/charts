---
"@fragiola/charts-svelte": patch
---

`@fragiola/charts-svelte`: a command the app runs inside its own `$effect` (the brush made the
selection, as React's `useEffect` does) no longer makes that effect follow the chart's counters:
the root's, the data table's, the live region's and `useChartSelector`'s listeners read and write
untracked, so the effect runs once per change of what it reads itself.

An HTML part's `render` snippet `props` (`RenderedProps`) are typed for any HTML element, so they
spread on another tag than the part's own (`<aside {...props}>` for a tooltip) under
`svelte-check`.
