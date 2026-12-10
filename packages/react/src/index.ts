// @fragiola/charts-react: the React adapter (AGENTS.md rule 3). The `Chart.*` parts render SVG over the
// core's view; the hooks give the same state to the app's own elements. The core is re-exported,
// so an app imports one package.
export * from "@fragiola/charts";
export type {
    ChartAnnotationProps,
    ChartAnnotationState,
} from "./components/chart-annotation.tsx";
export type {
    ChartAnnotationsProps,
    ChartAnnotationsState,
} from "./components/chart-annotations.tsx";
export type { ChartAreaProps } from "./components/chart-area.tsx";
export type { ChartAxisProps } from "./components/chart-axis.tsx";
export type { ChartAxisLineProps } from "./components/chart-axis-line.tsx";
export type {
    ChartAxisTickProps,
    ChartAxisTickState,
} from "./components/chart-axis-tick.tsx";
export type { ChartAxisTickLabelProps } from "./components/chart-axis-tick-label.tsx";
export type { ChartAxisTickMarkProps } from "./components/chart-axis-tick-mark.tsx";
export type {
    ChartAxisTicksProps,
    ChartTickFormatOptions,
    ChartTickFormatter,
} from "./components/chart-axis-ticks.tsx";
export type { ChartBarProps, ChartBarState } from "./components/chart-bar.tsx";
export type { ChartBarsProps } from "./components/chart-bars.tsx";
export type {
    ChartBrushProps,
    ChartBrushState,
} from "./components/chart-brush.tsx";
export type {
    ChartBrushHandleProps,
    ChartBrushHandleState,
} from "./components/chart-brush-handle.tsx";
export type {
    ChartCrosshairLineProps,
    ChartCrosshairLineState,
    ChartCrosshairMarkerProps,
    ChartCrosshairMarkerState,
    ChartCrosshairProps,
    ChartCrosshairState,
} from "./components/chart-crosshair.tsx";
export type {
    ChartDataTableProps,
    ChartDataTableState,
} from "./components/chart-data-table.tsx";
export type {
    ChartDataTableHeaderProps,
    ChartDataTableHeaderState,
} from "./components/chart-data-table-header.tsx";
export type {
    ChartDataTableSortProps,
    ChartDataTableSortState,
} from "./components/chart-data-table-sort.tsx";
export type {
    ChartEmptyProps,
    ChartEmptyState,
} from "./components/chart-empty.tsx";
export type {
    ChartFocusIndicatorProps,
    ChartFocusIndicatorState,
} from "./components/chart-focus-indicator.tsx";
export type {
    ChartGridlineState,
    ChartGridlinesProps,
} from "./components/chart-gridlines.tsx";
export type {
    ChartGuideProps,
    ChartGuideState,
} from "./components/chart-guide.tsx";
export type {
    ChartGuidesProps,
    ChartGuidesState,
} from "./components/chart-guides.tsx";
export type {
    ChartLayerProps,
    ChartLayerState,
} from "./components/chart-layer.tsx";
export type {
    ChartLegendProps,
    ChartLegendState,
} from "./components/chart-legend.tsx";
export type { ChartLegendItemProps } from "./components/chart-legend-item.tsx";
export type { ChartLegendLabelProps } from "./components/chart-legend-label.tsx";
export type { ChartLegendMarkerProps } from "./components/chart-legend-marker.tsx";
export type { ChartLineProps } from "./components/chart-line.tsx";
export type {
    ChartLiveRegionProps,
    ChartLiveRegionState,
} from "./components/chart-live-region.tsx";
export type {
    ChartMarkProps,
    ChartMarkState,
} from "./components/chart-mark.tsx";
export type {
    ChartMarksProps,
    ChartMarksState,
} from "./components/chart-marks.tsx";
export type {
    ChartPlotProps,
    ChartPlotState,
} from "./components/chart-plot.tsx";
export type {
    ChartPointProps,
    ChartPointState,
} from "./components/chart-point.tsx";
export type { ChartPointsProps } from "./components/chart-points.tsx";
export type {
    ChartRootProps,
    ChartRootState,
} from "./components/chart-root.tsx";
export type {
    ChartRuleProps,
    ChartRuleState,
} from "./components/chart-rule.tsx";
export type { ChartRulesProps } from "./components/chart-rules.tsx";
export type {
    ChartSelectedPointsProps,
    ChartSelectedPointsState,
} from "./components/chart-selected-points.tsx";
export type {
    ChartSeriesLayerState,
    ChartSeriesProps,
} from "./components/chart-series.tsx";
export type {
    ChartTooltipProps,
    ChartTooltipState,
} from "./components/chart-tooltip.tsx";
export type {
    ChartTooltipItemProps,
    ChartTooltipItemState,
} from "./components/chart-tooltip-item.tsx";
export type { ChartTooltipLabelProps } from "./components/chart-tooltip-label.tsx";
export type { ChartTooltipMarkerProps } from "./components/chart-tooltip-marker.tsx";
export type { ChartTooltipTitleProps } from "./components/chart-tooltip-title.tsx";
export type {
    ChartTooltipValueProps,
    ChartTooltipValueState,
} from "./components/chart-tooltip-value.tsx";
export type { ChartContextValue } from "./hooks/internal.ts";
export { useChart } from "./hooks/use-chart.ts";
export {
    type ChartAxisState,
    useChartAxis,
} from "./hooks/use-chart-axis.ts";
export { useChartBrush } from "./hooks/use-chart-brush.ts";
export { useChartEmpty } from "./hooks/use-chart-empty.ts";
export {
    type ChartFormat,
    useChartFormat,
} from "./hooks/use-chart-format.ts";
export {
    type ChartGesture,
    useChartGesture,
} from "./hooks/use-chart-gesture.ts";
export { useChartHover } from "./hooks/use-chart-hover.ts";
export { useChartHoverPoints } from "./hooks/use-chart-hover-points.ts";
export { useChartLayout } from "./hooks/use-chart-layout.ts";
export {
    type ChartLegendItemState,
    type ChartLegendToggleProps,
    useChartLegendItem,
} from "./hooks/use-chart-legend-item.ts";
export { type ChartRef, useChartRef } from "./hooks/use-chart-ref.ts";
export {
    type ChartSelectorOptions,
    useChartSelector,
} from "./hooks/use-chart-selector.ts";
export {
    type ChartSeriesState,
    useChartSeries,
} from "./hooks/use-chart-series.ts";
export { useChartSummary } from "./hooks/use-chart-summary.ts";
export { useChartView } from "./hooks/use-chart-view.ts";
export * as Chart from "./parts.ts";
export { type TypedChart, typedChart } from "./utils/typed-chart.ts";
export type {
    HtmlPartProps,
    PartProps,
    RenderedProps,
    RenderProp,
    SvgPartProps,
} from "./utils/use-render.ts";
