// @fragiola/charts-vue: the Vue adapter (AGENTS.md rule 3). The `Chart.*` parts render SVG over the
// core's view; the composables give the same state to the app's own elements. The core is
// re-exported, so an app imports one package.
export * from "@fragiola/charts";
export type {
    ChartAnnotationProps,
    ChartAnnotationSlots,
    ChartAnnotationState,
} from "./components/chart-annotation.ts";
export type {
    ChartAnnotationsProps,
    ChartAnnotationsSlots,
    ChartAnnotationsState,
} from "./components/chart-annotations.ts";
export type {
    ChartAreaProps,
    ChartAreaSlots,
} from "./components/chart-area.ts";
export type {
    ChartAxisProps,
    ChartAxisSlots,
} from "./components/chart-axis.ts";
export type {
    ChartAxisLineProps,
    ChartAxisLineSlots,
} from "./components/chart-axis-line.ts";
export type {
    ChartAxisTickProps,
    ChartAxisTickSlots,
    ChartAxisTickState,
} from "./components/chart-axis-tick.ts";
export type {
    ChartAxisTickLabelProps,
    ChartAxisTickLabelSlots,
} from "./components/chart-axis-tick-label.ts";
export type {
    ChartAxisTickMarkProps,
    ChartAxisTickMarkSlots,
} from "./components/chart-axis-tick-mark.ts";
export type {
    ChartAxisTicksProps,
    ChartAxisTicksSlots,
    ChartTickFormatOptions,
    ChartTickFormatter,
} from "./components/chart-axis-ticks.ts";
export type {
    ChartBarProps,
    ChartBarSlots,
    ChartBarState,
} from "./components/chart-bar.ts";
export type {
    ChartBarsProps,
    ChartBarsSlots,
} from "./components/chart-bars.ts";
export type {
    ChartBrushProps,
    ChartBrushSlots,
    ChartBrushState,
} from "./components/chart-brush.ts";
export type {
    ChartBrushHandleProps,
    ChartBrushHandleSlots,
    ChartBrushHandleState,
} from "./components/chart-brush-handle.ts";
export type {
    ChartCrosshairProps,
    ChartCrosshairSlots,
    ChartCrosshairState,
} from "./components/chart-crosshair.ts";
export type {
    ChartCrosshairLineProps,
    ChartCrosshairLineSlots,
    ChartCrosshairLineState,
} from "./components/chart-crosshair-line.ts";
export type {
    ChartCrosshairMarkerProps,
    ChartCrosshairMarkerSlots,
    ChartCrosshairMarkerState,
} from "./components/chart-crosshair-marker.ts";
export type {
    ChartDataTableEmits,
    ChartDataTableProps,
    ChartDataTableSlots,
    ChartDataTableState,
} from "./components/chart-data-table.ts";
export type {
    ChartDataTableHeaderProps,
    ChartDataTableHeaderSlots,
    ChartDataTableHeaderState,
} from "./components/chart-data-table-header.ts";
export type {
    ChartDataTableSortProps,
    ChartDataTableSortSlots,
    ChartDataTableSortState,
} from "./components/chart-data-table-sort.ts";
export type {
    ChartEmptyProps,
    ChartEmptySlots,
    ChartEmptyState,
} from "./components/chart-empty.ts";
export type {
    ChartFocusIndicatorProps,
    ChartFocusIndicatorSlots,
    ChartFocusIndicatorState,
} from "./components/chart-focus-indicator.ts";
export type {
    ChartGridlineState,
    ChartGridlinesProps,
    ChartGridlinesSlots,
} from "./components/chart-gridlines.ts";
export type {
    ChartGuideProps,
    ChartGuideSlots,
    ChartGuideState,
} from "./components/chart-guide.ts";
export type {
    ChartGuidesProps,
    ChartGuidesSlots,
    ChartGuidesState,
} from "./components/chart-guides.ts";
export type {
    ChartLayerProps,
    ChartLayerSlots,
    ChartLayerState,
} from "./components/chart-layer.ts";
export type {
    ChartLegendProps,
    ChartLegendSlots,
    ChartLegendState,
} from "./components/chart-legend.ts";
export type {
    ChartLegendItemProps,
    ChartLegendItemSlots,
} from "./components/chart-legend-item.ts";
export type {
    ChartLegendLabelProps,
    ChartLegendLabelSlots,
} from "./components/chart-legend-label.ts";
export type {
    ChartLegendMarkerProps,
    ChartLegendMarkerSlots,
} from "./components/chart-legend-marker.ts";
export type {
    ChartLineProps,
    ChartLineSlots,
} from "./components/chart-line.ts";
export type {
    ChartLiveRegionProps,
    ChartLiveRegionSlots,
    ChartLiveRegionState,
} from "./components/chart-live-region.ts";
export type {
    ChartMarkProps,
    ChartMarkSlots,
    ChartMarkState,
} from "./components/chart-mark.ts";
export type {
    ChartMarksProps,
    ChartMarksSlots,
    ChartMarksState,
} from "./components/chart-marks.ts";
export type {
    ChartPlotProps,
    ChartPlotSlots,
    ChartPlotState,
} from "./components/chart-plot.ts";
export type {
    ChartPointProps,
    ChartPointSlots,
    ChartPointState,
} from "./components/chart-point.ts";
export type {
    ChartPointsProps,
    ChartPointsSlots,
} from "./components/chart-points.ts";
export type {
    ChartRootEmits,
    ChartRootProps,
    ChartRootSlots,
    ChartRootState,
} from "./components/chart-root.ts";
export type {
    ChartRuleProps,
    ChartRuleSlots,
    ChartRuleState,
} from "./components/chart-rule.ts";
export type {
    ChartRulesProps,
    ChartRulesSlots,
} from "./components/chart-rules.ts";
export type {
    ChartSelectedPointsProps,
    ChartSelectedPointsSlots,
    ChartSelectedPointsState,
} from "./components/chart-selected-points.ts";
export type {
    ChartSeriesLayerState,
    ChartSeriesProps,
    ChartSeriesSlots,
} from "./components/chart-series.ts";
export type {
    ChartTooltipProps,
    ChartTooltipSlots,
    ChartTooltipState,
} from "./components/chart-tooltip.ts";
export type {
    ChartTooltipItemProps,
    ChartTooltipItemSlots,
    ChartTooltipItemState,
} from "./components/chart-tooltip-item.ts";
export type {
    ChartTooltipLabelProps,
    ChartTooltipLabelSlots,
} from "./components/chart-tooltip-label.ts";
export type {
    ChartTooltipMarkerProps,
    ChartTooltipMarkerSlots,
} from "./components/chart-tooltip-marker.ts";
export type {
    ChartTooltipTitleProps,
    ChartTooltipTitleSlots,
} from "./components/chart-tooltip-title.ts";
export type {
    ChartTooltipValueProps,
    ChartTooltipValueSlots,
    ChartTooltipValueState,
} from "./components/chart-tooltip-value.ts";
export type { ChartContextValue } from "./composables/internal.ts";
export { useChart } from "./composables/use-chart.ts";
export {
    type ChartAxisState,
    useChartAxis,
} from "./composables/use-chart-axis.ts";
export { useChartBrush } from "./composables/use-chart-brush.ts";
export { useChartEmpty } from "./composables/use-chart-empty.ts";
export {
    type ChartFormat,
    useChartFormat,
} from "./composables/use-chart-format.ts";
export {
    type ChartGesture,
    useChartGesture,
} from "./composables/use-chart-gesture.ts";
export { useChartHover } from "./composables/use-chart-hover.ts";
export { useChartHoverPoints } from "./composables/use-chart-hover-points.ts";
export { useChartLayout } from "./composables/use-chart-layout.ts";
export {
    type ChartLegendItemState,
    type ChartLegendToggleProps,
    useChartLegendItem,
} from "./composables/use-chart-legend-item.ts";
export { type ChartRef, useChartRef } from "./composables/use-chart-ref.ts";
export {
    type ChartSelectorOptions,
    useChartSelector,
} from "./composables/use-chart-selector.ts";
export {
    type ChartSeriesState,
    useChartSeries,
} from "./composables/use-chart-series.ts";
export { useChartSummary } from "./composables/use-chart-summary.ts";
export { useChartView } from "./composables/use-chart-view.ts";
export * as Chart from "./parts.ts";
export type { ChartPainterRef } from "./utils/painter-part.ts";
export type {
    ChartComponent,
    NoEmits,
    PrimitiveProps,
    SlotFunction,
} from "./utils/primitive.ts";
export type { AsProp, RenderSlot, RenderSlotProps } from "./utils/render.ts";
export { type TypedChart, typedChart } from "./utils/typed-chart.ts";
