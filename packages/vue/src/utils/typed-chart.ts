// The `Chart` namespace typed by the app's registry (Calendar's `typedCalendar`, fragiola/calendar
// packages/vue/src/typed.ts, same author and licence; packages/react's `typedChart`): the same
// components, with the series and axis ids bound once, since a template cannot pass type arguments.
import type { ChartTypes } from "@fragiola/charts";
import type {
    ChartAnnotationProps,
    ChartAnnotationSlots,
} from "../components/chart-annotation.ts";
import type {
    ChartAnnotationsProps,
    ChartAnnotationsSlots,
} from "../components/chart-annotations.ts";
import type {
    ChartAreaProps,
    ChartAreaSlots,
} from "../components/chart-area.ts";
import type {
    ChartAxisProps,
    ChartAxisSlots,
} from "../components/chart-axis.ts";
import type {
    ChartAxisLineProps,
    ChartAxisLineSlots,
} from "../components/chart-axis-line.ts";
import type {
    ChartAxisTickProps,
    ChartAxisTickSlots,
} from "../components/chart-axis-tick.ts";
import type {
    ChartAxisTickLabelProps,
    ChartAxisTickLabelSlots,
} from "../components/chart-axis-tick-label.ts";
import type {
    ChartAxisTickMarkProps,
    ChartAxisTickMarkSlots,
} from "../components/chart-axis-tick-mark.ts";
import type {
    ChartAxisTicksProps,
    ChartAxisTicksSlots,
} from "../components/chart-axis-ticks.ts";
import type { ChartBarProps, ChartBarSlots } from "../components/chart-bar.ts";
import type {
    ChartBarsProps,
    ChartBarsSlots,
} from "../components/chart-bars.ts";
import type {
    ChartBrushProps,
    ChartBrushSlots,
} from "../components/chart-brush.ts";
import type {
    ChartBrushHandleProps,
    ChartBrushHandleSlots,
} from "../components/chart-brush-handle.ts";
import type {
    ChartCrosshairProps,
    ChartCrosshairSlots,
} from "../components/chart-crosshair.ts";
import type {
    ChartCrosshairLineProps,
    ChartCrosshairLineSlots,
} from "../components/chart-crosshair-line.ts";
import type {
    ChartCrosshairMarkerProps,
    ChartCrosshairMarkerSlots,
} from "../components/chart-crosshair-marker.ts";
import type {
    ChartDataTableEmits,
    ChartDataTableProps,
    ChartDataTableSlots,
} from "../components/chart-data-table.ts";
import type {
    ChartDataTableHeaderProps,
    ChartDataTableHeaderSlots,
} from "../components/chart-data-table-header.ts";
import type {
    ChartDataTableSortProps,
    ChartDataTableSortSlots,
} from "../components/chart-data-table-sort.ts";
import type {
    ChartEmptyProps,
    ChartEmptySlots,
} from "../components/chart-empty.ts";
import type {
    ChartFocusIndicatorProps,
    ChartFocusIndicatorSlots,
} from "../components/chart-focus-indicator.ts";
import type {
    ChartGridlinesProps,
    ChartGridlinesSlots,
} from "../components/chart-gridlines.ts";
import type {
    ChartGuideProps,
    ChartGuideSlots,
} from "../components/chart-guide.ts";
import type {
    ChartGuidesProps,
    ChartGuidesSlots,
} from "../components/chart-guides.ts";
import type {
    ChartLayerProps,
    ChartLayerSlots,
} from "../components/chart-layer.ts";
import type {
    ChartLegendProps,
    ChartLegendSlots,
} from "../components/chart-legend.ts";
import type {
    ChartLegendItemProps,
    ChartLegendItemSlots,
} from "../components/chart-legend-item.ts";
import type {
    ChartLegendLabelProps,
    ChartLegendLabelSlots,
} from "../components/chart-legend-label.ts";
import type {
    ChartLegendMarkerProps,
    ChartLegendMarkerSlots,
} from "../components/chart-legend-marker.ts";
import type {
    ChartLineProps,
    ChartLineSlots,
} from "../components/chart-line.ts";
import type {
    ChartLiveRegionProps,
    ChartLiveRegionSlots,
} from "../components/chart-live-region.ts";
import type {
    ChartMarkProps,
    ChartMarkSlots,
} from "../components/chart-mark.ts";
import type {
    ChartMarksProps,
    ChartMarksSlots,
} from "../components/chart-marks.ts";
import type {
    ChartPlotProps,
    ChartPlotSlots,
} from "../components/chart-plot.ts";
import type {
    ChartPointProps,
    ChartPointSlots,
} from "../components/chart-point.ts";
import type {
    ChartPointsProps,
    ChartPointsSlots,
} from "../components/chart-points.ts";
import type {
    ChartRootEmits,
    ChartRootProps,
    ChartRootSlots,
} from "../components/chart-root.ts";
import type {
    ChartRuleProps,
    ChartRuleSlots,
} from "../components/chart-rule.ts";
import type {
    ChartRulesProps,
    ChartRulesSlots,
} from "../components/chart-rules.ts";
import type {
    ChartSelectedPointsProps,
    ChartSelectedPointsSlots,
} from "../components/chart-selected-points.ts";
import type {
    ChartSeriesProps,
    ChartSeriesSlots,
} from "../components/chart-series.ts";
import type {
    ChartTooltipProps,
    ChartTooltipSlots,
} from "../components/chart-tooltip.ts";
import type {
    ChartTooltipItemProps,
    ChartTooltipItemSlots,
} from "../components/chart-tooltip-item.ts";
import type {
    ChartTooltipLabelProps,
    ChartTooltipLabelSlots,
} from "../components/chart-tooltip-label.ts";
import type {
    ChartTooltipMarkerProps,
    ChartTooltipMarkerSlots,
} from "../components/chart-tooltip-marker.ts";
import type {
    ChartTooltipTitleProps,
    ChartTooltipTitleSlots,
} from "../components/chart-tooltip-title.ts";
import type {
    ChartTooltipValueProps,
    ChartTooltipValueSlots,
} from "../components/chart-tooltip-value.ts";
import * as parts from "../parts.ts";
import type { ChartComponent } from "./primitive.ts";

/** The `Chart` parts with the registry `T` bound: every `seriesId` and `axisId` is checked. */
export interface TypedChart<T extends ChartTypes> {
    Annotation: ChartComponent<
        ChartAnnotationProps<T>,
        ChartAnnotationSlots<T>
    >;
    Annotations: ChartComponent<
        ChartAnnotationsProps,
        ChartAnnotationsSlots<T>
    >;
    Area: ChartComponent<ChartAreaProps<T>, ChartAreaSlots<T>>;
    Axis: ChartComponent<ChartAxisProps<T>, ChartAxisSlots<T>>;
    AxisLine: ChartComponent<ChartAxisLineProps, ChartAxisLineSlots>;
    AxisTick: ChartComponent<ChartAxisTickProps, ChartAxisTickSlots<T>>;
    AxisTickLabel: ChartComponent<
        ChartAxisTickLabelProps,
        ChartAxisTickLabelSlots
    >;
    AxisTickMark: ChartComponent<
        ChartAxisTickMarkProps,
        ChartAxisTickMarkSlots
    >;
    AxisTicks: ChartComponent<ChartAxisTicksProps<T>, ChartAxisTicksSlots<T>>;
    Bar: ChartComponent<ChartBarProps, ChartBarSlots<T>>;
    Bars: ChartComponent<ChartBarsProps<T>, ChartBarsSlots>;
    Brush: ChartComponent<ChartBrushProps<T>, ChartBrushSlots<T>>;
    BrushHandle: ChartComponent<
        ChartBrushHandleProps<T>,
        ChartBrushHandleSlots<T>
    >;
    Crosshair: ChartComponent<ChartCrosshairProps, ChartCrosshairSlots<T>>;
    CrosshairLine: ChartComponent<
        ChartCrosshairLineProps<T>,
        ChartCrosshairLineSlots<T>
    >;
    CrosshairMarker: ChartComponent<
        ChartCrosshairMarkerProps<T>,
        ChartCrosshairMarkerSlots<T>
    >;
    DataTable: ChartComponent<
        ChartDataTableProps<T>,
        ChartDataTableSlots<T>,
        ChartDataTableEmits<T>
    >;
    DataTableHeader: ChartComponent<
        ChartDataTableHeaderProps<T>,
        ChartDataTableHeaderSlots<T>
    >;
    DataTableSort: ChartComponent<
        ChartDataTableSortProps,
        ChartDataTableSortSlots<T>
    >;
    Empty: ChartComponent<ChartEmptyProps, ChartEmptySlots>;
    FocusIndicator: ChartComponent<
        ChartFocusIndicatorProps,
        ChartFocusIndicatorSlots<T>
    >;
    Gridlines: ChartComponent<ChartGridlinesProps<T>, ChartGridlinesSlots<T>>;
    Guide: ChartComponent<ChartGuideProps, ChartGuideSlots>;
    Guides: ChartComponent<ChartGuidesProps, ChartGuidesSlots>;
    Layer: ChartComponent<ChartLayerProps, ChartLayerSlots>;
    Legend: ChartComponent<ChartLegendProps, ChartLegendSlots<T>>;
    LegendItem: ChartComponent<
        ChartLegendItemProps<T>,
        ChartLegendItemSlots<T>
    >;
    LegendLabel: ChartComponent<
        ChartLegendLabelProps,
        ChartLegendLabelSlots<T>
    >;
    LegendMarker: ChartComponent<
        ChartLegendMarkerProps,
        ChartLegendMarkerSlots<T>
    >;
    Line: ChartComponent<ChartLineProps<T>, ChartLineSlots<T>>;
    LiveRegion: ChartComponent<ChartLiveRegionProps, ChartLiveRegionSlots>;
    Mark: ChartComponent<ChartMarkProps, ChartMarkSlots>;
    Marks: ChartComponent<ChartMarksProps<T>, ChartMarksSlots>;
    Plot: ChartComponent<ChartPlotProps, ChartPlotSlots>;
    Point: ChartComponent<ChartPointProps<T>, ChartPointSlots<T>>;
    Points: ChartComponent<ChartPointsProps<T>, ChartPointsSlots<T>>;
    Root: ChartComponent<ChartRootProps<T>, ChartRootSlots, ChartRootEmits<T>>;
    Rule: ChartComponent<ChartRuleProps, ChartRuleSlots<T>>;
    Rules: ChartComponent<ChartRulesProps<T>, ChartRulesSlots<T>>;
    SelectedPoints: ChartComponent<
        ChartSelectedPointsProps,
        ChartSelectedPointsSlots<T>
    >;
    Series: ChartComponent<ChartSeriesProps, ChartSeriesSlots<T>>;
    Tooltip: ChartComponent<ChartTooltipProps, ChartTooltipSlots<T>>;
    TooltipItem: ChartComponent<
        ChartTooltipItemProps<T>,
        ChartTooltipItemSlots<T>
    >;
    TooltipLabel: ChartComponent<
        ChartTooltipLabelProps,
        ChartTooltipLabelSlots<T>
    >;
    TooltipMarker: ChartComponent<
        ChartTooltipMarkerProps,
        ChartTooltipMarkerSlots<T>
    >;
    TooltipTitle: ChartComponent<
        ChartTooltipTitleProps,
        ChartTooltipTitleSlots<T>
    >;
    TooltipValue: ChartComponent<
        ChartTooltipValueProps,
        ChartTooltipValueSlots<T>
    >;
}

/**
 * The `Chart` parts typed by your registry, bound once:
 *
 * ```ts
 * type Types = { seriesId: "revenue" | "cost"; axisId: "time" | "amount" };
 * const Chart = typedChart<Types>();
 * // <Chart.Axis axis-id="time" />: checked; <Chart.LegendItem series-id="revenu" />: an error
 * ```
 *
 * The same components as `Chart` (nothing is wrapped).
 */
export function typedChart<T extends ChartTypes>(): TypedChart<T> {
    return parts as unknown as TypedChart<T>;
}
