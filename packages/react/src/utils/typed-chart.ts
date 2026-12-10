// The `Chart` namespace typed by the app's registry (Calendar's `typedCalendar`,
// fragiola/calendar packages/vue/src/typed.ts, same author and licence): the same components,
// with the series and axis ids bound once instead of at every part.
import type { ChartTypes } from "@fragiola/charts";
import type * as React from "react";
import type { ChartAnnotationProps } from "../components/chart-annotation.tsx";
import type { ChartAnnotationsProps } from "../components/chart-annotations.tsx";
import type { ChartAreaProps } from "../components/chart-area.tsx";
import type { ChartAxisProps } from "../components/chart-axis.tsx";
import type { ChartAxisLineProps } from "../components/chart-axis-line.tsx";
import type { ChartAxisTickProps } from "../components/chart-axis-tick.tsx";
import type { ChartAxisTickLabelProps } from "../components/chart-axis-tick-label.tsx";
import type { ChartAxisTickMarkProps } from "../components/chart-axis-tick-mark.tsx";
import type { ChartAxisTicksProps } from "../components/chart-axis-ticks.tsx";
import type { ChartBarProps } from "../components/chart-bar.tsx";
import type { ChartBarsProps } from "../components/chart-bars.tsx";
import type { ChartBrushProps } from "../components/chart-brush.tsx";
import type { ChartBrushHandleProps } from "../components/chart-brush-handle.tsx";
import type {
    ChartCrosshairLineProps,
    ChartCrosshairMarkerProps,
    ChartCrosshairProps,
} from "../components/chart-crosshair.tsx";
import type { ChartDataTableProps } from "../components/chart-data-table.tsx";
import type { ChartDataTableHeaderProps } from "../components/chart-data-table-header.tsx";
import type { ChartDataTableSortProps } from "../components/chart-data-table-sort.tsx";
import type { ChartEmptyProps } from "../components/chart-empty.tsx";
import type { ChartFocusIndicatorProps } from "../components/chart-focus-indicator.tsx";
import type { ChartGridlinesProps } from "../components/chart-gridlines.tsx";
import type { ChartGuideProps } from "../components/chart-guide.tsx";
import type { ChartGuidesProps } from "../components/chart-guides.tsx";
import type { ChartLayerProps } from "../components/chart-layer.tsx";
import type { ChartLegendProps } from "../components/chart-legend.tsx";
import type { ChartLegendItemProps } from "../components/chart-legend-item.tsx";
import type { ChartLegendLabelProps } from "../components/chart-legend-label.tsx";
import type { ChartLegendMarkerProps } from "../components/chart-legend-marker.tsx";
import type { ChartLineProps } from "../components/chart-line.tsx";
import type { ChartLiveRegionProps } from "../components/chart-live-region.tsx";
import type { ChartMarkProps } from "../components/chart-mark.tsx";
import type { ChartMarksProps } from "../components/chart-marks.tsx";
import type { ChartPlotProps } from "../components/chart-plot.tsx";
import type { ChartPointProps } from "../components/chart-point.tsx";
import type { ChartPointsProps } from "../components/chart-points.tsx";
import type { ChartRootProps } from "../components/chart-root.tsx";
import type { ChartRuleProps } from "../components/chart-rule.tsx";
import type { ChartRulesProps } from "../components/chart-rules.tsx";
import type { ChartSelectedPointsProps } from "../components/chart-selected-points.tsx";
import type { ChartSeriesProps } from "../components/chart-series.tsx";
import type { ChartTooltipProps } from "../components/chart-tooltip.tsx";
import type { ChartTooltipItemProps } from "../components/chart-tooltip-item.tsx";
import type { ChartTooltipLabelProps } from "../components/chart-tooltip-label.tsx";
import type { ChartTooltipMarkerProps } from "../components/chart-tooltip-marker.tsx";
import type { ChartTooltipTitleProps } from "../components/chart-tooltip-title.tsx";
import type { ChartTooltipValueProps } from "../components/chart-tooltip-value.tsx";
import * as parts from "../parts.ts";

type Part<Props> = (props: Props) => React.ReactElement | null;

/** The `Chart` parts with the registry `T` bound: every `seriesId` and `axisId` is checked. */
export interface TypedChart<T extends ChartTypes> {
    Annotation: Part<ChartAnnotationProps<T>>;
    Annotations: Part<ChartAnnotationsProps<T>>;
    Area: Part<ChartAreaProps<T>>;
    Axis: Part<ChartAxisProps<T>>;
    AxisLine: Part<ChartAxisLineProps<T>>;
    AxisTick: Part<ChartAxisTickProps<T>>;
    AxisTickLabel: Part<ChartAxisTickLabelProps<T>>;
    AxisTickMark: Part<ChartAxisTickMarkProps<T>>;
    AxisTicks: Part<ChartAxisTicksProps<T>>;
    Bar: Part<ChartBarProps<T>>;
    Bars: Part<ChartBarsProps<T>>;
    Brush: Part<ChartBrushProps<T>>;
    BrushHandle: Part<ChartBrushHandleProps<T>>;
    Crosshair: Part<ChartCrosshairProps<T>>;
    CrosshairLine: Part<ChartCrosshairLineProps<T>>;
    CrosshairMarker: Part<ChartCrosshairMarkerProps<T>>;
    DataTable: Part<ChartDataTableProps<T>>;
    DataTableHeader: Part<ChartDataTableHeaderProps<T>>;
    DataTableSort: Part<ChartDataTableSortProps<T>>;
    Empty: Part<ChartEmptyProps>;
    FocusIndicator: Part<ChartFocusIndicatorProps<T>>;
    Gridlines: Part<ChartGridlinesProps<T>>;
    Guide: Part<ChartGuideProps>;
    Guides: Part<ChartGuidesProps>;
    Layer: Part<ChartLayerProps>;
    Legend: Part<ChartLegendProps<T>>;
    LegendItem: Part<ChartLegendItemProps<T>>;
    LegendLabel: Part<ChartLegendLabelProps<T>>;
    LegendMarker: Part<ChartLegendMarkerProps<T>>;
    Line: Part<ChartLineProps<T>>;
    LiveRegion: Part<ChartLiveRegionProps>;
    Mark: Part<ChartMarkProps>;
    Marks: Part<ChartMarksProps<T>>;
    Plot: Part<ChartPlotProps>;
    Point: Part<ChartPointProps<T>>;
    Points: Part<ChartPointsProps<T>>;
    /** generic over the rows, as `Chart.Root`: a series field the rows lack fails to compile */
    Root: <Row extends object = object, F extends string = string>(
        props: ChartRootProps<T, Row, F>,
    ) => React.ReactElement;
    Rule: Part<ChartRuleProps<T>>;
    Rules: Part<ChartRulesProps<T>>;
    SelectedPoints: Part<ChartSelectedPointsProps<T>>;
    Series: Part<ChartSeriesProps<T>>;
    Tooltip: Part<ChartTooltipProps<T>>;
    TooltipItem: Part<ChartTooltipItemProps<T>>;
    TooltipLabel: Part<ChartTooltipLabelProps<T>>;
    TooltipMarker: Part<ChartTooltipMarkerProps<T>>;
    TooltipTitle: Part<ChartTooltipTitleProps<T>>;
    TooltipValue: Part<ChartTooltipValueProps<T>>;
}

/**
 * The `Chart` parts typed by your registry, bound once:
 *
 * ```tsx
 * type Types = { seriesId: "revenue" | "cost"; axisId: "time" | "amount" };
 * const Chart = typedChart<Types>();
 *
 * <Chart.Axis axisId="time" />            // checked
 * <Chart.LegendItem seriesId="revenu" />  // a compile error
 * ```
 *
 * The same components as `Chart` (nothing is wrapped): `Chart.Series<Types>` and
 * `typedChart<Types>().Series` are one function.
 */
export function typedChart<T extends ChartTypes>(): TypedChart<T> {
    return parts as unknown as TypedChart<T>;
}
