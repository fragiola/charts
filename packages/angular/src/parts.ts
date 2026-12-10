// `CHART`: every part of the main entry, for a component's `imports` (React's `Chart` namespace:
// the same parts, each a directive on the app's own element).

import {
    ChartAnnotations,
    ChartAnnotationsTemplate,
} from "./components/chart-annotations.ts";
import { ChartAxis } from "./components/chart-axis.ts";
import { ChartAxisTickLabel } from "./components/chart-axis-tick-label.ts";
import { ChartCrosshair } from "./components/chart-crosshair.ts";
import {
    ChartDataTable,
    ChartDataTableCaptionTemplate,
    ChartDataTableHeaderTemplate,
    ChartDataTableRowTemplate,
} from "./components/chart-data-table.ts";
import { ChartGridlines } from "./components/chart-gridlines.ts";
import { ChartGuides, ChartGuidesTemplate } from "./components/chart-guides.ts";
import { ChartLayer } from "./components/chart-layer.ts";
import { ChartLegend, ChartLegendTemplate } from "./components/chart-legend.ts";
import { ChartLegendLabel } from "./components/chart-legend-label.ts";
import { ChartLiveRegion } from "./components/chart-live-region.ts";
import { ChartMarks, ChartMarksTemplate } from "./components/chart-marks.ts";
import { ChartPlot } from "./components/chart-plot.ts";
import { ChartRoot } from "./components/chart-root.ts";
import {
    ChartSelectedPoints,
    ChartSelectedPointsTemplate,
} from "./components/chart-selected-points.ts";
import { ChartSeries, ChartSeriesTemplate } from "./components/chart-series.ts";
import { ChartTooltip } from "./components/chart-tooltip.ts";
import { ChartTooltipItem } from "./components/chart-tooltip-item.ts";
import { ChartTooltipLabel } from "./components/chart-tooltip-label.ts";
import { ChartTooltipTitle } from "./components/chart-tooltip-title.ts";
import { ChartTooltipValue } from "./components/chart-tooltip-value.ts";
import { ChartAnnotation } from "./directives/chart-annotation.ts";
import { ChartArea } from "./directives/chart-area.ts";
import { ChartAxisLine } from "./directives/chart-axis-line.ts";
import { ChartAxisTick } from "./directives/chart-axis-tick.ts";
import { ChartAxisTickMark } from "./directives/chart-axis-tick-mark.ts";
import { ChartAxisTicks } from "./directives/chart-axis-ticks.ts";
import { ChartBar } from "./directives/chart-bar.ts";
import { ChartBars } from "./directives/chart-bars.ts";
import { ChartBrush } from "./directives/chart-brush.ts";
import { ChartBrushHandle } from "./directives/chart-brush-handle.ts";
import { ChartCrosshairLine } from "./directives/chart-crosshair-line.ts";
import { ChartCrosshairMarker } from "./directives/chart-crosshair-marker.ts";
import { ChartDataTableHeader } from "./directives/chart-data-table-header.ts";
import { ChartDataTableSort } from "./directives/chart-data-table-sort.ts";
import { ChartEmpty } from "./directives/chart-empty.ts";
import { ChartFocusIndicator } from "./directives/chart-focus-indicator.ts";
import { ChartGuide } from "./directives/chart-guide.ts";
import { ChartLegendItem } from "./directives/chart-legend-item.ts";
import { ChartLegendMarker } from "./directives/chart-legend-marker.ts";
import { ChartLine } from "./directives/chart-line.ts";
import { ChartMark } from "./directives/chart-mark.ts";
import { ChartPoint } from "./directives/chart-point.ts";
import { ChartPoints } from "./directives/chart-points.ts";
import { ChartRule } from "./directives/chart-rule.ts";
import { ChartRules } from "./directives/chart-rules.ts";
import { ChartTooltipMarker } from "./directives/chart-tooltip-marker.ts";

/** Every part of the main entry, React's `Chart.*` (and their item templates): `imports: [CHART]`. */
export const CHART = [
    ChartAnnotation,
    ChartAnnotations,
    ChartAnnotationsTemplate,
    ChartArea,
    ChartAxis,
    ChartAxisLine,
    ChartAxisTick,
    ChartAxisTickLabel,
    ChartAxisTickMark,
    ChartAxisTicks,
    ChartBar,
    ChartBars,
    ChartBrush,
    ChartBrushHandle,
    ChartCrosshair,
    ChartCrosshairLine,
    ChartCrosshairMarker,
    ChartDataTable,
    ChartDataTableCaptionTemplate,
    ChartDataTableHeader,
    ChartDataTableHeaderTemplate,
    ChartDataTableRowTemplate,
    ChartDataTableSort,
    ChartEmpty,
    ChartFocusIndicator,
    ChartGridlines,
    ChartGuide,
    ChartGuides,
    ChartGuidesTemplate,
    ChartLayer,
    ChartLegend,
    ChartLegendItem,
    ChartLegendLabel,
    ChartLegendMarker,
    ChartLegendTemplate,
    ChartLine,
    ChartLiveRegion,
    ChartMark,
    ChartMarks,
    ChartMarksTemplate,
    ChartPlot,
    ChartPoint,
    ChartPoints,
    ChartRoot,
    ChartRule,
    ChartRules,
    ChartSelectedPoints,
    ChartSelectedPointsTemplate,
    ChartSeries,
    ChartSeriesTemplate,
    ChartTooltip,
    ChartTooltipItem,
    ChartTooltipLabel,
    ChartTooltipMarker,
    ChartTooltipTitle,
    ChartTooltipValue,
] as const;
