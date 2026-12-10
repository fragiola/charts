// How the chart and its panels look. Colours are Fragiola palette roles; the chart's shapes are
// the theme's `--charts-*` tokens. The focus shows twice, on purpose: the plot's outline says the
// chart has the keyboard, and the focus indicator says where in the chart it is.
import type { ChartSeriesState } from "@fragiola/charts-angular";

const SERIES_COLOR: Record<string, string> = {
    core: "[color:var(--charts-series-1-color)]",
    cloud: "[color:var(--charts-series-2-color)]",
    support: "[color:var(--charts-series-3-color)]",
};
const colorOf = (seriesId: string) => SERIES_COLOR[seriesId] ?? "";

export const styles = {
    // the root is not the frame: it also holds the panels
    root: "flex flex-col gap-3 p-4 text-palette-contrast [font-family:var(--charts-font)]",
    frame: "palette-raised relative h-72 w-full select-none border border-palette-line bg-palette-base text-palette-contrast [border-radius:var(--charts-radius)]",
    plot: "outline-none [border-radius:var(--charts-radius)] data-focus-visible:outline-solid data-focus-visible:outline-palette-ring data-focus-visible:[outline-width:var(--charts-focus-width)] data-focus-visible:-outline-offset-2",
    gridline:
        "[stroke-dasharray:var(--charts-grid-dash)] [stroke-width:var(--charts-grid-width)] [stroke:var(--charts-grid)]",
    series: (state: ChartSeriesState) => colorOf(state.seriesId),
    bar: "fill-current stroke-palette-contrast stroke-0 [fill-opacity:var(--charts-bar-opacity)] [rx:var(--charts-bar-radius)] data-hovered:[fill-opacity:1] data-selected:[stroke-width:var(--charts-focus-width)]",
    axisLine:
        "[stroke-width:var(--charts-axis-width)] [stroke:var(--charts-axis)]",
    tickLabel: "[fill:var(--charts-label)] [font-size:var(--charts-size)]",
    focusIndicator:
        "fill-none stroke-palette-contrast [stroke-width:var(--charts-focus-width)]",
    legend: "absolute end-3 top-2 flex gap-1",
    legendItem:
        "flex cursor-pointer items-center gap-1.5 px-2 py-0.5 text-xs text-palette-contrast transition-colors hover:bg-palette-soft focus-visible:outline-2 focus-visible:outline-palette-ring data-hidden:text-palette-accent/85 data-hidden:line-through [border-radius:var(--charts-legend-radius)] [transition-duration:var(--charts-motion)]",
    swatch: (seriesId: string) =>
        `size-2.5 bg-current [border-radius:var(--charts-swatch-radius)] ${colorOf(seriesId)}`,
    path: "flex flex-wrap items-center gap-2",
    pathText: "me-auto text-sm font-medium text-palette-contrast",
    panel: "flex flex-col gap-1.5",
    panelTitle: "m-0 text-sm font-medium text-palette-accent/85",
    heard: "m-0 flex min-h-24 list-none flex-col gap-1 p-0 text-sm",
    heardItem: "text-palette-accent/85 first:text-palette-contrast",
    heardEmpty: "text-palette-accent/85",
    keysList:
        "m-0 grid grid-cols-[max-content_1fr] items-center gap-x-4 gap-y-1.5 text-sm",
    keysRow: "contents",
    keysTerm: "flex items-center gap-1",
    keysAction: "m-0 text-palette-accent/85",
};
