---
"@fragiola/charts": minor
"@fragiola/charts-react": minor
"@fragiola/charts-vue": minor
---

`@fragiola/charts-vue`, the Vue adapter: every part of the SVG layer (`Chart.Root`, `Plot`,
`Layer`, `Series`, `Line`, `Area`, `Bars`, `Bar`, `Points`, `Point`, `SelectedPoints`, `Marks`,
`Mark`, `Guides`, `Guide`, `Axis`, `AxisLine`, `AxisTicks`, `AxisTick`, `AxisTickMark`,
`AxisTickLabel`, `Gridlines`, `Crosshair`, `CrosshairLine`, `CrosshairMarker`, `FocusIndicator`,
`Tooltip`, `Legend`, `LegendItem`, `Brush`, `BrushHandle`, `Empty`, `LiveRegion`) with the React
package's contract: the same elements, `data-*` attributes, state, keyboard and ARIA, written the
Vue way (the `as` prop and the `#render` slot, plain `class` and `style`, default scoped slots for
the children functions, `v-model:*` and `@*-change` events on the root). The lower layer is its
composables (`useChart`, `useChartSelector`, `useChartRef`, `useChartAxis`, `useChartSeries`,
`useChartLegendItem`, `useChartHover`, ...), returning computed refs, and `typedChart<T>()` binds
the registry's ids in templates. The core is re-exported whole.
