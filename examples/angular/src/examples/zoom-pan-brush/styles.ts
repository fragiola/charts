// How the chart, its brush and its controls look. Colours are Fragiola palette roles; the chart's
// shapes are the theme's `--charts-*` tokens. The plot's cursor follows the gesture under way
// (`data-panning`, `data-brushing`), and a brush handle shows only what a person needs: a grip
// when it is hovered, a ring when it has the keyboard's focus. The brushed period is grabbed to
// move it, and rings when it has the focus.
import type {
    ChartCrosshairState,
    ChartSeriesState,
} from "@fragiola/charts-angular";

const SERIES_COLOR: Record<string, string> = {
    lisbon: "[color:var(--charts-series-1-color)] [--series-dash:var(--charts-series-1-dash)]",
    porto: "[color:var(--charts-series-2-color)] [--series-dash:var(--charts-series-2-dash)]",
};
const colorOf = (seriesId: string | undefined) =>
    (seriesId && SERIES_COLOR[seriesId]) || "";

export const styles = {
    // the root is not the frame: it also holds the controls
    root: "flex flex-col gap-3 p-4 text-palette-contrast [font-family:var(--charts-font)]",
    bar: "flex flex-wrap items-center gap-2",
    period: "ms-auto text-sm text-palette-accent/85 tabular-nums",
    frame: "palette-raised relative h-80 w-full select-none border border-palette-line bg-palette-base text-palette-contrast [border-radius:var(--charts-radius)]",
    plot: "cursor-crosshair outline-none [border-radius:var(--charts-radius)] data-brushing:cursor-col-resize data-focus-visible:outline-solid data-focus-visible:outline-palette-ring data-focus-visible:[outline-width:var(--charts-focus-width)] data-focus-visible:-outline-offset-2 data-panning:cursor-grabbing",
    gridline:
        "[stroke-dasharray:var(--charts-grid-dash)] [stroke-width:var(--charts-grid-width)] [stroke:var(--charts-grid)]",
    series: (state: ChartSeriesState) => colorOf(state.seriesId),
    line: "stroke-current [stroke-dasharray:var(--series-dash)] [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:var(--charts-line-width)]",
    tickMark:
        "[stroke-width:var(--charts-axis-width)] [stroke:var(--charts-axis)]",
    tickLabel: "[fill:var(--charts-label)] [font-size:var(--charts-size)]",
    brush: "cursor-grab fill-palette-accent/10 stroke-palette-accent outline-none focus-visible:stroke-palette-ring focus-visible:[stroke-width:2] data-brushing:cursor-grabbing",
    brushHandle:
        "cursor-ew-resize fill-transparent outline-none hover:fill-palette-accent/40 focus-visible:fill-palette-ring",
    crosshairLine:
        "[stroke-dasharray:var(--charts-crosshair-dash)] [stroke-width:var(--charts-crosshair-width)] [stroke:var(--charts-crosshair)]",
    crosshairMarker: (state: ChartCrosshairState) =>
        `fill-palette-base stroke-current [r:var(--charts-point-radius)] [stroke-width:var(--charts-line-width)] ${colorOf(state.hover.target?.seriesId)}`,
    focusIndicator:
        "fill-none stroke-palette-ring [stroke-width:var(--charts-focus-width)]",
    tooltip:
        "palette-raised flex flex-col gap-0.5 whitespace-nowrap border border-palette-line bg-palette-base text-xs text-palette-contrast [border-radius:var(--charts-tooltip-radius)] [box-shadow:var(--charts-tooltip-shadow)] [padding:var(--charts-tooltip-py)_var(--charts-tooltip-px)]",
    tooltipSeries: (seriesId: string) => `font-medium ${colorOf(seriesId)}`,
    tooltipDay: "text-palette-accent/85",
    tooltipValue: "tabular-nums",
};
