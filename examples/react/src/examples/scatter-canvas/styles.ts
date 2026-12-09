// How the scatter chart looks. The points are painted on a canvas, which has no element per mark
// to put a class on: its look is CSS custom properties on the canvas element (token mode), set by
// classes like any part's style. The theme already sets the chart-wide ones the painter reads
// (`--charts-point-size`, `--charts-point-shape`, `--charts-unselected-opacity`); `canvas` below
// gives each series its colour. Everything over the canvas is SVG and HTML, styled as usual.
import type { ChartTooltipState } from "@fragiola/charts-react";

const SERIES_COLOR: Record<string, string> = {
    north: "[color:var(--charts-series-1-color)]",
    east: "[color:var(--charts-series-2-color)]",
    south: "[color:var(--charts-series-3-color)]",
    west: "[color:var(--charts-series-4-color)]",
};
const colorOf = (seriesId: string) => SERIES_COLOR[seriesId] ?? "";

export const styles = {
    figure: "m-0 flex flex-col gap-3 p-4 [font-family:var(--charts-font)]",
    caption: "text-sm font-medium text-palette-contrast",
    root: "palette-raised h-96 w-full select-none border border-palette-line bg-palette-base text-palette-contrast [border-radius:var(--charts-radius)]",
    // the painter's per-series token is `--charts-series-<series id>-color`
    canvas: "[--charts-series-east-color:var(--charts-series-2-color)] [--charts-series-north-color:var(--charts-series-1-color)] [--charts-series-south-color:var(--charts-series-3-color)] [--charts-series-west-color:var(--charts-series-4-color)]",
    plot: "cursor-crosshair outline-none [border-radius:var(--charts-radius)] data-focus-visible:outline-solid data-focus-visible:outline-palette-ring data-focus-visible:[outline-width:var(--charts-focus-width)] data-focus-visible:-outline-offset-2 data-panning:cursor-grabbing",
    gridline:
        "[stroke-dasharray:var(--charts-grid-dash)] [stroke-width:var(--charts-grid-width)] [stroke:var(--charts-grid)]",
    brush: "fill-palette-accent/10 stroke-palette-accent",
    tickMark:
        "[stroke-width:var(--charts-axis-width)] [stroke:var(--charts-axis)]",
    tickLabel: "[fill:var(--charts-label)] [font-size:var(--charts-size)]",
    selectedPoint: (seriesId: string) =>
        `fill-none stroke-current [stroke-width:var(--charts-focus-width)] ${colorOf(seriesId)}`,
    crosshairMarker:
        "fill-none stroke-palette-contrast [stroke-width:var(--charts-focus-width)]",
    focusIndicator:
        "fill-none stroke-palette-ring [stroke-width:var(--charts-focus-width)]",
    tooltip: (state: ChartTooltipState) =>
        `palette-raised flex -translate-y-1/2 flex-col gap-0.5 whitespace-nowrap border border-palette-line bg-palette-base text-xs text-palette-contrast [border-radius:var(--charts-tooltip-radius)] [box-shadow:var(--charts-tooltip-shadow)] [padding:var(--charts-tooltip-py)_var(--charts-tooltip-px)] ${
            state.side === "left"
                ? "-translate-x-[calc(100%+12px)]"
                : "translate-x-3"
        }`,
    tooltipSeries: (seriesId: string) => `font-medium ${colorOf(seriesId)}`,
    tooltipValue: "tabular-nums",
    legend: "absolute end-3 top-2 flex gap-1",
    legendItem:
        "flex cursor-pointer items-center gap-1.5 bg-palette-base/80 px-2 py-0.5 text-xs text-palette-contrast transition-colors hover:bg-palette-soft focus-visible:outline-2 focus-visible:outline-palette-ring data-hidden:text-palette-accent/85 data-hidden:line-through [border-radius:var(--charts-legend-radius)] [transition-duration:var(--charts-motion)]",
    swatch: (seriesId: string) =>
        `size-2.5 bg-current [border-radius:var(--charts-swatch-radius)] ${colorOf(seriesId)}`,
    live: "sr-only",
    actions: "absolute start-12 top-1.5",
};
