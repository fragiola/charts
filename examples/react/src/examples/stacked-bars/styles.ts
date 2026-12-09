// How the bar chart looks. Colours are Fragiola palette roles; the bars' corners and opacity, the
// gridlines and the label font are the theme's `--charts-*` tokens. Swap these for your own.
import type { ChartSeriesState } from "@fragiola/charts-react";

const SERIES_COLOR: Record<string, string> = {
    core: "[color:var(--charts-series-1-color)]",
    cloud: "[color:var(--charts-series-2-color)]",
    support: "[color:var(--charts-series-3-color)]",
};
const colorOf = (seriesId: string) => SERIES_COLOR[seriesId] ?? "";

export const styles = {
    figure: "m-0 flex flex-col gap-3 p-4 [font-family:var(--charts-font)]",
    header: "flex flex-wrap items-center justify-between gap-3",
    caption: "text-sm font-medium text-palette-contrast",
    root: "palette-raised h-80 w-full select-none border border-palette-line bg-palette-base text-palette-contrast [border-radius:var(--charts-radius)]",
    plot: "outline-none [border-radius:var(--charts-radius)] data-focus-visible:outline-solid data-focus-visible:outline-palette-ring data-focus-visible:[outline-width:var(--charts-focus-width)] data-focus-visible:-outline-offset-2 data-hovering:cursor-pointer",
    gridline:
        "[stroke-dasharray:var(--charts-grid-dash)] [stroke-width:var(--charts-grid-width)] [stroke:var(--charts-grid)]",
    series: (state: ChartSeriesState) => colorOf(state.seriesId),
    // hover and selection are the part's `data-*` state: no handler here
    bar: "fill-current stroke-palette-contrast stroke-0 [fill-opacity:var(--charts-bar-opacity)] [rx:var(--charts-bar-radius)] data-hovered:[fill-opacity:1] data-selected:[stroke-width:var(--charts-focus-width)]",
    axisLine:
        "[stroke-width:var(--charts-axis-width)] [stroke:var(--charts-axis)]",
    tickLabel: "[fill:var(--charts-label)] [font-size:var(--charts-size)]",
    focusIndicator:
        "fill-none stroke-palette-ring [stroke-width:var(--charts-focus-width)]",
    tooltip:
        "palette-raised flex translate-x-3 -translate-y-full flex-col gap-0.5 whitespace-nowrap border border-palette-line bg-palette-base text-xs text-palette-contrast [border-radius:var(--charts-tooltip-radius)] [box-shadow:var(--charts-tooltip-shadow)] [padding:var(--charts-tooltip-py)_var(--charts-tooltip-px)]",
    tooltipSeries: (seriesId: string) => `font-medium ${colorOf(seriesId)}`,
    tooltipValue: "tabular-nums",
    legend: "absolute start-12 top-2 flex gap-1",
    legendItem:
        "flex cursor-pointer items-center gap-1.5 px-2 py-0.5 text-xs text-palette-contrast transition-colors hover:bg-palette-soft focus-visible:outline-2 focus-visible:outline-palette-ring data-hidden:text-palette-accent/85 data-hidden:line-through [border-radius:var(--charts-legend-radius)] [transition-duration:var(--charts-motion)]",
    swatch: (seriesId: string) =>
        `size-2.5 bg-current [border-radius:var(--charts-swatch-radius)] ${colorOf(seriesId)}`,
};
