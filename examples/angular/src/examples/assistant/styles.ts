// How the chart and the conversation look. Colours are Fragiola palette roles; the chart's shapes
// are the theme's `--charts-*` tokens. A refused call is told from an applied one by its words
// and its palette, never by colour alone.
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
    layout: "flex flex-col gap-3 p-4 text-palette-contrast [font-family:var(--charts-font)]",
    bar: "flex flex-wrap items-center gap-2",
    root: "palette-raised relative h-72 w-full select-none border border-palette-line bg-palette-base text-palette-contrast [border-radius:var(--charts-radius)]",
    plot: "cursor-crosshair outline-none [border-radius:var(--charts-radius)] data-focus-visible:outline-solid data-focus-visible:outline-palette-ring data-focus-visible:[outline-width:var(--charts-focus-width)] data-focus-visible:-outline-offset-2 data-panning:cursor-grabbing",
    gridline:
        "[stroke-dasharray:var(--charts-grid-dash)] [stroke-width:var(--charts-grid-width)] [stroke:var(--charts-grid)]",
    series: (state: ChartSeriesState) => colorOf(state.seriesId),
    line: "stroke-current [stroke-dasharray:var(--series-dash)] [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:var(--charts-line-width)]",
    brush: "fill-palette-accent/10 stroke-palette-accent",
    tickMark:
        "[stroke-width:var(--charts-axis-width)] [stroke:var(--charts-axis)]",
    tickLabel: "[fill:var(--charts-label)] [font-size:var(--charts-size)]",
    selectedPoint: (seriesId: string) =>
        `fill-current stroke-palette-base [r:var(--charts-point-radius)] [stroke-width:var(--charts-line-width)] ${colorOf(seriesId)}`,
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
    legend: "absolute end-3 top-2 flex gap-1",
    legendItem:
        "flex cursor-pointer items-center gap-1.5 px-2 py-0.5 text-xs text-palette-contrast transition-colors hover:bg-palette-soft focus-visible:outline-2 focus-visible:outline-palette-ring data-hidden:text-palette-accent/85 data-hidden:line-through [border-radius:var(--charts-legend-radius)] [transition-duration:var(--charts-motion)]",
    swatch: (seriesId: string) =>
        `size-2.5 bg-current [border-radius:var(--charts-swatch-radius)] ${colorOf(seriesId)}`,
    panel: "flex flex-col gap-3",
    requests: "m-0 flex min-w-0 flex-wrap gap-2 border-0 p-0",
    requestsTitle: "mb-2 p-0 text-sm text-palette-accent/85",
    empty: "m-0 text-sm text-palette-accent/85",
    transcript: "m-0 flex list-none flex-col gap-3 p-0",
    exchange:
        "flex flex-col gap-1.5 border-s-2 border-palette-line ps-3 text-sm",
    prompt: "m-0 font-medium text-palette-contrast",
    step: "flex flex-col gap-1",
    // wrapped, not scrolled: a call is short, and a scrolling block would need a tab stop
    call: "block border border-palette-line bg-palette-soft px-2 py-1 font-mono text-xs text-palette-contrast [overflow-wrap:anywhere] [border-radius:var(--charts-tooltip-radius)]",
    applied: "text-xs font-medium text-palette-accent/85",
    refused:
        "palette-danger self-start bg-palette-soft px-2 py-0.5 text-xs font-medium text-palette-accent [border-radius:var(--charts-tooltip-radius)]",
    reply: "m-0 text-palette-accent/85",
};
