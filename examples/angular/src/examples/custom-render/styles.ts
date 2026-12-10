// How the re-composed chart looks. Colours are Fragiola palette roles; the chart's shapes are the
// theme's `--charts-*` tokens. Two of these are functions: a part's class may follow its state,
// which is how the wind line is dashed and the forecast is told apart without a prop.
import type {
    ChartCrosshairState,
    ChartSeriesState,
} from "@fragiola/charts-angular";

const SERIES_COLOR: Record<string, string> = {
    solar: "[color:var(--charts-series-2-color)]",
    wind: "[color:var(--charts-series-1-color)]",
};
const colorOf = (seriesId: string | undefined) =>
    (seriesId && SERIES_COLOR[seriesId]) || "";
/** the wind line's dash, on the line and on its legend swatch */
const dashOf = (seriesId: string) =>
    seriesId === "wind" ? "[stroke-dasharray:6_4]" : "";

export const styles = {
    // the root is not the frame here: it also holds the legend and the readout
    root: "flex flex-col gap-3 p-4 text-palette-contrast [font-family:var(--charts-font)]",
    bar: "flex flex-wrap items-center gap-x-4 gap-y-2",
    legend: "m-0 flex min-w-0 gap-2 border-0 p-0",
    legendSwitch:
        "flex cursor-pointer items-center gap-2 border border-palette-line bg-palette-base px-3 py-1 text-xs text-palette-contrast transition-colors hover:bg-palette-soft focus-visible:outline-2 focus-visible:outline-palette-ring data-hidden:text-palette-accent/85 [border-radius:var(--charts-legend-radius)] [transition-duration:var(--charts-motion)]",
    legendState: "text-palette-accent/85",
    swatch: (seriesId: string) => `h-2 w-5 shrink-0 ${colorOf(seriesId)}`,
    swatchLine: (seriesId: string) =>
        `stroke-current [stroke-linecap:round] [stroke-width:var(--charts-line-width)] ${dashOf(seriesId)}`,
    readout: "ms-auto block text-sm text-palette-accent/85 tabular-nums",
    frame: "palette-raised relative h-80 w-full select-none border border-palette-line bg-palette-base text-palette-contrast [border-radius:var(--charts-radius)]",
    plot: "cursor-crosshair outline-none [border-radius:var(--charts-radius)] data-focus-visible:outline-solid data-focus-visible:outline-palette-ring data-focus-visible:[outline-width:var(--charts-focus-width)] data-focus-visible:-outline-offset-2 data-panning:cursor-grabbing",
    gridline:
        "[stroke-dasharray:2_4] [stroke-width:var(--charts-grid-width)] [stroke:var(--charts-grid)]",
    series: (state: ChartSeriesState) => colorOf(state.seriesId),
    // a class from the part's state: which series this line is
    line: (state: ChartSeriesState) =>
        `stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:var(--charts-line-width)] ${dashOf(state.seriesId)}`,
    // the tick carries `data-month-start`, and its children read it through the group
    dayTick: "group",
    tickMark:
        "[stroke-width:var(--charts-axis-width)] [stroke:var(--charts-axis)] group-data-month-start:[stroke:var(--charts-label)]",
    dayLabel:
        "[fill:var(--charts-label)] [font-size:var(--charts-size)] group-data-month-start:fill-palette-contrast group-data-month-start:font-semibold",
    pill: "fill-palette-soft stroke-palette-line",
    pillLabel:
        "fill-palette-contrast tabular-nums [font-size:var(--charts-size)]",
    crosshairLine:
        "[stroke-dasharray:var(--charts-crosshair-dash)] [stroke-width:var(--charts-crosshair-width)] [stroke:var(--charts-crosshair)]",
    crosshairMarker: (state: ChartCrosshairState) =>
        `fill-current stroke-palette-base [r:var(--charts-point-radius)] [stroke-width:var(--charts-line-width)] ${colorOf(state.hover.target?.seriesId)}`,
    focusIndicator:
        "fill-none stroke-palette-ring [stroke-width:var(--charts-focus-width)]",
    // the roles swapped: the tooltip is the page's contrast colour, its text the page's base
    tooltip:
        "flex items-baseline gap-2 whitespace-nowrap bg-palette-contrast px-3 py-1 text-xs text-palette-base [border-radius:var(--charts-legend-radius)] [box-shadow:var(--charts-tooltip-shadow)]",
    tooltipSeries: "font-semibold",
    tooltipValue: "tabular-nums",
};
