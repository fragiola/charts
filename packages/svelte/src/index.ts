// @fragiola/charts-svelte: the Svelte adapter (AGENTS.md rule 3). The `Chart.*` parts render SVG
// over the core's view; the runes give the same state to the app's own elements. The core is
// re-exported, so an app imports one package.
export * from "@fragiola/charts";
export type {
    ChartAnnotationProps,
    ChartAnnotationState,
} from "./components/chart-annotation.svelte";
export type {
    ChartAnnotationsProps,
    ChartAnnotationsState,
} from "./components/chart-annotations.svelte";
export type { ChartAreaProps } from "./components/chart-area.svelte";
export type { ChartAxisProps } from "./components/chart-axis.svelte";
export type { ChartAxisLineProps } from "./components/chart-axis-line.svelte";
export type {
    ChartAxisTickProps,
    ChartAxisTickState,
} from "./components/chart-axis-tick.svelte";
export type { ChartAxisTickLabelProps } from "./components/chart-axis-tick-label.svelte";
export type { ChartAxisTickMarkProps } from "./components/chart-axis-tick-mark.svelte";
export type { ChartAxisTicksProps } from "./components/chart-axis-ticks.svelte";
export type {
    ChartBarProps,
    ChartBarState,
} from "./components/chart-bar.svelte";
export type { ChartBarsProps } from "./components/chart-bars.svelte";
export type {
    ChartBrushProps,
    ChartBrushState,
} from "./components/chart-brush.svelte";
export type {
    ChartBrushHandleProps,
    ChartBrushHandleState,
} from "./components/chart-brush-handle.svelte";
export type {
    ChartCrosshairProps,
    ChartCrosshairState,
} from "./components/chart-crosshair.svelte";
export type {
    ChartCrosshairLineProps,
    ChartCrosshairLineState,
} from "./components/chart-crosshair-line.svelte";
export type {
    ChartCrosshairMarkerProps,
    ChartCrosshairMarkerState,
} from "./components/chart-crosshair-marker.svelte";
export type {
    ChartDataTableProps,
    ChartDataTableState,
} from "./components/chart-data-table.svelte";
export type {
    ChartDataTableHeaderProps,
    ChartDataTableHeaderState,
} from "./components/chart-data-table-header.svelte";
export type {
    ChartDataTableSortProps,
    ChartDataTableSortState,
} from "./components/chart-data-table-sort.svelte";
export type {
    ChartEmptyProps,
    ChartEmptyState,
} from "./components/chart-empty.svelte";
export type {
    ChartFocusIndicatorProps,
    ChartFocusIndicatorState,
} from "./components/chart-focus-indicator.svelte";
export type {
    ChartGridlineState,
    ChartGridlinesProps,
} from "./components/chart-gridlines.svelte";
export type {
    ChartGuideProps,
    ChartGuideState,
} from "./components/chart-guide.svelte";
export type {
    ChartGuidesProps,
    ChartGuidesState,
} from "./components/chart-guides.svelte";
export type {
    ChartLayerProps,
    ChartLayerState,
} from "./components/chart-layer.svelte";
export type {
    ChartLegendProps,
    ChartLegendState,
} from "./components/chart-legend.svelte";
export type { ChartLegendItemProps } from "./components/chart-legend-item.svelte";
export type { ChartLegendLabelProps } from "./components/chart-legend-label.svelte";
export type { ChartLegendMarkerProps } from "./components/chart-legend-marker.svelte";
export type { ChartLineProps } from "./components/chart-line.svelte";
export type {
    ChartLiveRegionProps,
    ChartLiveRegionState,
} from "./components/chart-live-region.svelte";
export type {
    ChartMarkProps,
    ChartMarkState,
} from "./components/chart-mark.svelte";
export type {
    ChartMarksProps,
    ChartMarksState,
} from "./components/chart-marks.svelte";
export type {
    ChartPlotProps,
    ChartPlotState,
} from "./components/chart-plot.svelte";
export type {
    ChartPointProps,
    ChartPointState,
} from "./components/chart-point.svelte";
export type { ChartPointsProps } from "./components/chart-points.svelte";
export type {
    ChartRootOwnProps,
    ChartRootProps,
    ChartRootState,
} from "./components/chart-root.svelte";
export type {
    ChartRuleProps,
    ChartRuleState,
} from "./components/chart-rule.svelte";
export type { ChartRulesProps } from "./components/chart-rules.svelte";
export type {
    ChartSelectedPointsProps,
    ChartSelectedPointsState,
} from "./components/chart-selected-points.svelte";
export type {
    ChartSeriesLayerState,
    ChartSeriesProps,
} from "./components/chart-series.svelte";
export type {
    ChartTooltipProps,
    ChartTooltipState,
} from "./components/chart-tooltip.svelte";
export type {
    ChartTooltipItemProps,
    ChartTooltipItemState,
} from "./components/chart-tooltip-item.svelte";
export type { ChartTooltipLabelProps } from "./components/chart-tooltip-label.svelte";
export type { ChartTooltipMarkerProps } from "./components/chart-tooltip-marker.svelte";
export type { ChartTooltipTitleProps } from "./components/chart-tooltip-title.svelte";
export type {
    ChartTooltipValueProps,
    ChartTooltipValueState,
} from "./components/chart-tooltip-value.svelte";
export * as Chart from "./parts.js";
export type { ChartValue, MaybeGetter } from "./runes/internal.svelte.js";
export { useChart } from "./runes/use-chart.svelte.js";
export {
    type ChartAxisState,
    useChartAxis,
} from "./runes/use-chart-axis.svelte.js";
export { useChartBrush } from "./runes/use-chart-brush.svelte.js";
export { useChartEmpty } from "./runes/use-chart-empty.svelte.js";
export { useChartFormat } from "./runes/use-chart-format.svelte.js";
export {
    type ChartGesture,
    useChartGesture,
} from "./runes/use-chart-gesture.svelte.js";
export { useChartHover } from "./runes/use-chart-hover.svelte.js";
export { useChartHoverPoints } from "./runes/use-chart-hover-points.svelte.js";
export { useChartLayout } from "./runes/use-chart-layout.svelte.js";
export {
    type ChartLegendItemState,
    type ChartLegendToggleProps,
    useChartLegendItem,
} from "./runes/use-chart-legend-item.svelte.js";
export { type ChartRef, useChartRef } from "./runes/use-chart-ref.svelte.js";
export {
    type ChartSelectorOptions,
    useChartSelector,
} from "./runes/use-chart-selector.svelte.js";
export {
    type ChartSeriesState,
    useChartSeries,
} from "./runes/use-chart-series.svelte.js";
export { useChartSummary } from "./runes/use-chart-summary.svelte.js";
export { useChartView } from "./runes/use-chart-view.svelte.js";
export type {
    ChartContextValue,
    ChartFormat,
    ChartTickFormatOptions,
    ChartTickFormatter,
} from "./utils/context.js";
export type {
    HtmlPartProps,
    PartProps,
    RenderedProps,
    RenderSnippet,
    RenderSnippetProps,
    StyleValue,
    SvgPartProps,
} from "./utils/render.js";
export { type TypedChart, typedChart } from "./utils/typed-chart.js";
