---
"@fragiola/charts-svelte": minor
---

`@fragiola/charts-svelte`, the Svelte 5 adapter: every part of the SVG layer (`Chart.Root`,
`Plot`, `Layer`, `Series`, `Line`, `Area`, `Bars`, `Bar`, `Points`, `Point`, `SelectedPoints`,
`Marks`, `Mark`, `Guides`, `Guide`, `Axis`, `AxisLine`, `AxisTicks`, `AxisTick`, `AxisTickMark`,
`AxisTickLabel`, `Gridlines`, `Crosshair`, `CrosshairLine`, `CrosshairMarker`, `FocusIndicator`,
`Tooltip`, `Legend`, `LegendItem`, `Brush`, `BrushHandle`, `Empty`, `LiveRegion`) with the React
package's contract: the same elements, `data-*` attributes, state, keyboard and ARIA, written the
Svelte way (the `render` snippet, `class` and `style` as values or functions of the state,
`children` snippets for the children functions, `bind:ref`, `bind:*` and `on*change` callbacks on
the root). The lower layer is its runes (`useChart`, `useChartSelector`, `useChartRef`,
`useChartAxis`, `useChartSeries`, `useChartLegendItem`, `useChartHover`, ...), read through
`current`, and `typedChart<T>()` binds the registry's ids in templates. The core is re-exported
whole.
