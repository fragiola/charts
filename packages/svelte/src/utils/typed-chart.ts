// The `Chart` namespace typed by the app's registry: the Svelte form of the React and Vue
// `typedChart` (Calendar's `typedCalendar`, Flow's `typedFlow`, same author and licence). A
// template passes no type argument to a component, and a snippet's parameter is not inferred from
// the component's generics unless it is annotated, so the series and axis ids are bound once.
import type { ChartTypes } from "@fragiola/charts";
import type { Component } from "svelte";
import type { ChartAnnotationProps } from "../components/chart-annotation.svelte";
import type { ChartAnnotationsProps } from "../components/chart-annotations.svelte";
import type { ChartAreaProps } from "../components/chart-area.svelte";
import type { ChartAxisProps } from "../components/chart-axis.svelte";
import type { ChartAxisLineProps } from "../components/chart-axis-line.svelte";
import type { ChartAxisTickProps } from "../components/chart-axis-tick.svelte";
import type { ChartAxisTickLabelProps } from "../components/chart-axis-tick-label.svelte";
import type { ChartAxisTickMarkProps } from "../components/chart-axis-tick-mark.svelte";
import type { ChartAxisTicksProps } from "../components/chart-axis-ticks.svelte";
import type { ChartBarProps } from "../components/chart-bar.svelte";
import type { ChartBarsProps } from "../components/chart-bars.svelte";
import type { ChartBrushProps } from "../components/chart-brush.svelte";
import type { ChartBrushHandleProps } from "../components/chart-brush-handle.svelte";
import type { ChartCrosshairProps } from "../components/chart-crosshair.svelte";
import type { ChartCrosshairLineProps } from "../components/chart-crosshair-line.svelte";
import type { ChartCrosshairMarkerProps } from "../components/chart-crosshair-marker.svelte";
import type { ChartDataTableProps } from "../components/chart-data-table.svelte";
import type { ChartDataTableHeaderProps } from "../components/chart-data-table-header.svelte";
import type { ChartDataTableSortProps } from "../components/chart-data-table-sort.svelte";
import type { ChartEmptyProps } from "../components/chart-empty.svelte";
import type { ChartFocusIndicatorProps } from "../components/chart-focus-indicator.svelte";
import type { ChartGridlinesProps } from "../components/chart-gridlines.svelte";
import type { ChartGuideProps } from "../components/chart-guide.svelte";
import type { ChartGuidesProps } from "../components/chart-guides.svelte";
import type { ChartLayerProps } from "../components/chart-layer.svelte";
import type { ChartLegendProps } from "../components/chart-legend.svelte";
import type { ChartLegendItemProps } from "../components/chart-legend-item.svelte";
import type { ChartLegendLabelProps } from "../components/chart-legend-label.svelte";
import type { ChartLegendMarkerProps } from "../components/chart-legend-marker.svelte";
import type { ChartLineProps } from "../components/chart-line.svelte";
import type { ChartLiveRegionProps } from "../components/chart-live-region.svelte";
import type { ChartMarkProps } from "../components/chart-mark.svelte";
import type { ChartMarksProps } from "../components/chart-marks.svelte";
import type { ChartPlotProps } from "../components/chart-plot.svelte";
import type { ChartPointProps } from "../components/chart-point.svelte";
import type { ChartPointsProps } from "../components/chart-points.svelte";
import type { ChartRootProps } from "../components/chart-root.svelte";
import type { ChartRuleProps } from "../components/chart-rule.svelte";
import type { ChartRulesProps } from "../components/chart-rules.svelte";
import type { ChartSelectedPointsProps } from "../components/chart-selected-points.svelte";
import type { ChartSeriesProps } from "../components/chart-series.svelte";
import type { ChartTooltipProps } from "../components/chart-tooltip.svelte";
import type { ChartTooltipItemProps } from "../components/chart-tooltip-item.svelte";
import type { ChartTooltipLabelProps } from "../components/chart-tooltip-label.svelte";
import type { ChartTooltipMarkerProps } from "../components/chart-tooltip-marker.svelte";
import type { ChartTooltipTitleProps } from "../components/chart-tooltip-title.svelte";
import type { ChartTooltipValueProps } from "../components/chart-tooltip-value.svelte";
import * as parts from "../parts.js";

/** The `Chart` parts with the registry `T` bound: every `seriesId` and `axisId` is checked. */
export interface TypedChart<T extends ChartTypes> {
    Area: Component<ChartAreaProps<T>, Record<string, never>, "ref">;
    Axis: Component<ChartAxisProps<T>, Record<string, never>, "ref">;
    AxisLine: Component<ChartAxisLineProps<T>, Record<string, never>, "ref">;
    AxisTick: Component<ChartAxisTickProps<T>, Record<string, never>, "ref">;
    AxisTickLabel: Component<
        ChartAxisTickLabelProps<T>,
        Record<string, never>,
        "ref"
    >;
    AxisTickMark: Component<
        ChartAxisTickMarkProps<T>,
        Record<string, never>,
        "ref"
    >;
    AxisTicks: Component<ChartAxisTicksProps<T>, Record<string, never>, never>;
    Bar: Component<ChartBarProps<T>, Record<string, never>, "ref">;
    Bars: Component<ChartBarsProps<T>, Record<string, never>, never>;
    Brush: Component<ChartBrushProps<T>, Record<string, never>, "ref">;
    BrushHandle: Component<
        ChartBrushHandleProps<T>,
        Record<string, never>,
        "ref"
    >;
    Crosshair: Component<ChartCrosshairProps<T>, Record<string, never>, "ref">;
    CrosshairLine: Component<
        ChartCrosshairLineProps<T>,
        Record<string, never>,
        "ref"
    >;
    CrosshairMarker: Component<
        ChartCrosshairMarkerProps<T>,
        Record<string, never>,
        "ref"
    >;
    DataTable: Component<
        ChartDataTableProps<T>,
        Record<string, never>,
        "sort" | "ref"
    >;
    DataTableHeader: Component<
        ChartDataTableHeaderProps<T>,
        Record<string, never>,
        "ref"
    >;
    DataTableSort: Component<
        ChartDataTableSortProps<T>,
        Record<string, never>,
        "ref"
    >;
    Empty: Component<ChartEmptyProps, Record<string, never>, "ref">;
    FocusIndicator: Component<
        ChartFocusIndicatorProps<T>,
        Record<string, never>,
        "ref"
    >;
    Annotation: Component<
        ChartAnnotationProps<T>,
        Record<string, never>,
        "ref"
    >;
    Annotations: Component<
        ChartAnnotationsProps<T>,
        Record<string, never>,
        "ref"
    >;
    Gridlines: Component<ChartGridlinesProps<T>, Record<string, never>, "ref">;
    Guide: Component<ChartGuideProps, Record<string, never>, "ref">;
    Guides: Component<ChartGuidesProps, Record<string, never>, "ref">;
    Layer: Component<ChartLayerProps, Record<string, never>, "ref">;
    Legend: Component<ChartLegendProps<T>, Record<string, never>, "ref">;
    LegendItem: Component<
        ChartLegendItemProps<T>,
        Record<string, never>,
        "ref"
    >;
    LegendLabel: Component<
        ChartLegendLabelProps<T>,
        Record<string, never>,
        "ref"
    >;
    LegendMarker: Component<
        ChartLegendMarkerProps<T>,
        Record<string, never>,
        "ref"
    >;
    Line: Component<ChartLineProps<T>, Record<string, never>, "ref">;
    LiveRegion: Component<ChartLiveRegionProps, Record<string, never>, "ref">;
    Mark: Component<ChartMarkProps, Record<string, never>, "ref">;
    Marks: Component<ChartMarksProps<T>, Record<string, never>, "ref">;
    Plot: Component<ChartPlotProps, Record<string, never>, "ref">;
    Point: Component<ChartPointProps<T>, Record<string, never>, "ref">;
    Points: Component<ChartPointsProps<T>, Record<string, never>, never>;
    Root: Component<
        ChartRootProps<T>,
        Record<string, never>,
        | "viewport"
        | "hiddenSeries"
        | "selection"
        | "brush"
        | "focusedPoint"
        | "ref"
    >;
    Rule: Component<ChartRuleProps<T>, Record<string, never>, "ref">;
    Rules: Component<ChartRulesProps<T>, Record<string, never>, never>;
    SelectedPoints: Component<
        ChartSelectedPointsProps<T>,
        Record<string, never>,
        "ref"
    >;
    Series: Component<ChartSeriesProps<T>, Record<string, never>, "ref">;
    Tooltip: Component<ChartTooltipProps<T>, Record<string, never>, "ref">;
    TooltipItem: Component<
        ChartTooltipItemProps<T>,
        Record<string, never>,
        "ref"
    >;
    TooltipLabel: Component<
        ChartTooltipLabelProps<T>,
        Record<string, never>,
        "ref"
    >;
    TooltipMarker: Component<
        ChartTooltipMarkerProps<T>,
        Record<string, never>,
        "ref"
    >;
    TooltipTitle: Component<
        ChartTooltipTitleProps<T>,
        Record<string, never>,
        "ref"
    >;
    TooltipValue: Component<
        ChartTooltipValueProps<T>,
        Record<string, never>,
        "ref"
    >;
}

/**
 * The `Chart` parts typed by your registry, bound once:
 *
 * ```svelte
 * <script lang="ts">
 *     type Types = { seriesId: "revenue" | "cost"; axisId: "time" | "amount" };
 *     const Chart = typedChart<Types>();
 * </script>
 *
 * <Chart.Axis axisId="time" />            <!-- checked -->
 * <Chart.LegendItem seriesId="revenu" />  <!-- an error under svelte-check -->
 * ```
 *
 * The same components as `Chart` (nothing is wrapped).
 */
export function typedChart<T extends ChartTypes>(): TypedChart<T> {
    return parts as unknown as TypedChart<T>;
}
