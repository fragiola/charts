---
"@fragiola/charts": minor
"@fragiola/charts-react": minor
"@fragiola/charts-vue": minor
"@fragiola/charts-angular": minor
---

`@fragiola/charts-angular`, the Angular adapter (Angular 22, zoneless): every part of the SVG
layer as a standalone directive on the app's own element (`[chartRoot]`, `[chartPlot]`,
`[chartLayer]`, `[chartSeries]`, `[chartLine]`, `[chartArea]`, `*chartBars`, `[chartBar]`,
`*chartPoints`, `[chartPoint]`, `[chartSelectedPoints]`, `[chartMarks]`, `[chartMark]`,
`[chartGuides]`, `[chartGuide]`, `[chartAxis]`, `[chartAxisLine]`, `*chartAxisTicks`,
`[chartAxisTick]`, `[chartAxisTickMark]`, `[chartAxisTickLabel]`, `[chartGridlines]`,
`[chartCrosshair]`, `[chartCrosshairLine]`, `[chartCrosshairMarker]`, `[chartFocusIndicator]`,
`[chartTooltip]`, `[chartLegend]`, `[chartLegendItem]`, `[chartBrush]`, `[chartBrushHandle]`,
`[chartEmpty]`, `[chartLiveRegion]`; `CHART` lists them) with the React package's contract: the
same elements, `data-*` attributes, state, keyboard and ARIA, written the Angular way (item
templates, a `state` signal on each part, `[(viewport)]` and the other two-way bindings and
`…ChangeDetails` outputs on the root). The lower layer is its injection functions
(`injectChart`, `injectChartSelector`, `injectChartRef`, `injectChartAxis`, `injectChartSeries`,
`injectChartLegendItem`, `injectChartHover`, ...), returning signals. The core is re-exported
whole.
