# @fragiola/charts-react

The React adapter of [Fragiola Charts](https://fragiola.com/charts): composable, headless
primitives (`Chart.Root`, `Plot`, `Series`, `Line`, `Area`, `Bars`, `Points`, `Axis`, `AxisTicks`,
`Gridlines`, `Tooltip`, `Crosshair`, `Brush`, `BrushHandle`, `Legend`, `Empty`, `FocusIndicator`,
`LiveRegion`, `DataTable`, ...) and hooks (`useChart`, `useChartRef`, `useChartSelector`,
`useChartSeries`, `useChartAxis`, `useChartHover`, `useChartLegendItem`, ...) over `@fragiola/charts`, which it re-exports whole. The parts render
SVG; `ChartCanvas`, `ChartWebgl` and `ChartWorkerCanvas` draw the same view on a canvas, from the
opt-in entries `/canvas`, `/webgl` and `/worker`. It ships no CSS, no text and no accessible names
of its own: every mark is yours to style, through `className`, `style`, `render` and `data-*`.

```sh
pnpm add @fragiola/charts-react
```

Documentation: **<https://fragiola.com/charts>**. ESM only.

MIT licence.
