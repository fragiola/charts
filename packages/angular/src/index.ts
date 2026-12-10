// @fragiola/charts-angular: the Angular adapter (AGENTS.md rule 3). The parts are directives on
// the app's own elements (`CHART` lists them); the injection functions give the same state to the
// app's own components. The core is re-exported, so an app imports one package.
export * from "@fragiola/charts";
export { ChartAxis } from "./components/chart-axis.ts";
export { ChartAxisTickLabel } from "./components/chart-axis-tick-label.ts";
export { ChartCrosshair } from "./components/chart-crosshair.ts";
export {
    type ChartGridlineState,
    ChartGridlines,
} from "./components/chart-gridlines.ts";
export {
    ChartGuides,
    type ChartGuidesContext,
    type ChartGuidesState,
    ChartGuidesTemplate,
} from "./components/chart-guides.ts";
export { ChartLayer, type ChartLayerState } from "./components/chart-layer.ts";
export {
    ChartLegend,
    type ChartLegendContext,
    type ChartLegendState,
    ChartLegendTemplate,
} from "./components/chart-legend.ts";
export {
    ChartLiveRegion,
    type ChartLiveRegionState,
} from "./components/chart-live-region.ts";
export {
    ChartMarks,
    type ChartMarksContext,
    type ChartMarksState,
    ChartMarksTemplate,
} from "./components/chart-marks.ts";
export { ChartPlot, type ChartPlotState } from "./components/chart-plot.ts";
export {
    type ChartChangeDetails,
    ChartRoot,
    type ChartRootState,
} from "./components/chart-root.ts";
export {
    ChartSelectedPoints,
    type ChartSelectedPointsState,
    ChartSelectedPointsTemplate,
} from "./components/chart-selected-points.ts";
export {
    ChartSeries,
    type ChartSeriesContext,
    type ChartSeriesLayerState,
    ChartSeriesTemplate,
} from "./components/chart-series.ts";
export {
    ChartTooltip,
    type ChartTooltipState,
} from "./components/chart-tooltip.ts";
export { ChartArea } from "./directives/chart-area.ts";
export { ChartAxisLine } from "./directives/chart-axis-line.ts";
export { ChartAxisTick } from "./directives/chart-axis-tick.ts";
export { ChartAxisTickMark } from "./directives/chart-axis-tick-mark.ts";
export {
    ChartAxisTicks,
    type ChartAxisTicksContext,
    type ChartTickFormatOptions,
    type ChartTickFormatter,
} from "./directives/chart-axis-ticks.ts";
export { ChartBar, type ChartBarState } from "./directives/chart-bar.ts";
export { ChartBars, type ChartBarsContext } from "./directives/chart-bars.ts";
export { ChartBrush, type ChartBrushState } from "./directives/chart-brush.ts";
export {
    ChartBrushHandle,
    type ChartBrushHandleState,
} from "./directives/chart-brush-handle.ts";
export {
    ChartCrosshairLine,
    type ChartCrosshairLineState,
} from "./directives/chart-crosshair-line.ts";
export {
    ChartCrosshairMarker,
    type ChartCrosshairMarkerState,
} from "./directives/chart-crosshair-marker.ts";
export { ChartEmpty, type ChartEmptyState } from "./directives/chart-empty.ts";
export {
    ChartFocusIndicator,
    type ChartFocusIndicatorState,
} from "./directives/chart-focus-indicator.ts";
export { ChartGuide, type ChartGuideState } from "./directives/chart-guide.ts";
export { ChartLegendItem } from "./directives/chart-legend-item.ts";
export { ChartLine } from "./directives/chart-line.ts";
export { ChartMark, type ChartMarkState } from "./directives/chart-mark.ts";
export { ChartPoint, type ChartPointState } from "./directives/chart-point.ts";
export {
    ChartPoints,
    type ChartPointsContext,
} from "./directives/chart-points.ts";
export type { ChartAxisTickState } from "./inject/axis-tokens.ts";
export type { ChartCrosshairState } from "./inject/crosshair-token.ts";
export { injectChart } from "./inject/inject-chart.ts";
export {
    type ChartAxisState,
    injectChartAxis,
} from "./inject/inject-chart-axis.ts";
export { injectChartBrush } from "./inject/inject-chart-brush.ts";
export { injectChartEmpty } from "./inject/inject-chart-empty.ts";
export {
    type ChartFormat,
    injectChartFormat,
} from "./inject/inject-chart-format.ts";
export {
    type ChartGesture,
    injectChartGesture,
} from "./inject/inject-chart-gesture.ts";
export { injectChartHover } from "./inject/inject-chart-hover.ts";
export { injectChartHoverPoints } from "./inject/inject-chart-hover-points.ts";
export { injectChartLayout } from "./inject/inject-chart-layout.ts";
export {
    type ChartLegendItemState,
    type ChartLegendToggleProps,
    injectChartLegendItem,
} from "./inject/inject-chart-legend-item.ts";
export { type ChartRef, injectChartRef } from "./inject/inject-chart-ref.ts";
export {
    type ChartSelectorOptions,
    injectChartSelector,
} from "./inject/inject-chart-selector.ts";
export {
    type ChartSeriesState,
    injectChartSeries,
} from "./inject/inject-chart-series.ts";
export { injectChartSummary } from "./inject/inject-chart-summary.ts";
export { injectChartView } from "./inject/inject-chart-view.ts";
export type { ChartContextValue } from "./inject/internal.ts";
export { CHART } from "./parts.ts";
export type { AttributeRecord } from "./utils/bind-attributes.ts";
export type { ValueOrSignal } from "./utils/value-or-signal.ts";
