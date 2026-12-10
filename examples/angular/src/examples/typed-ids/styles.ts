// How the chart and the list of typos look. The series' colours are keyed by the registry's ids:
// a series added to `Types` and forgotten here does not compile either.
import type {
    ChartCrosshairState,
    ChartSeriesState,
} from "@fragiola/charts-angular";
import type { Types } from "./chart";

const SERIES_COLOR: Record<Types["seriesId"], string> = {
    revenue:
        "[color:var(--charts-series-1-color)] [--series-dash:var(--charts-series-1-dash)]",
    cost: "[color:var(--charts-series-2-color)] [--series-dash:var(--charts-series-2-dash)]",
};
const colorOf = (seriesId: Types["seriesId"] | undefined) =>
    seriesId ? SERIES_COLOR[seriesId] : "";

export const styles = {
    layout: "flex flex-col gap-3 p-4 text-palette-contrast [font-family:var(--charts-font)]",
    bar: "flex flex-wrap items-center gap-2",
    root: "flex flex-col gap-3",
    plot: "cursor-crosshair outline-none [border-radius:var(--charts-radius)] data-focus-visible:outline-solid data-focus-visible:outline-palette-ring data-focus-visible:[outline-width:var(--charts-focus-width)] data-focus-visible:-outline-offset-2 data-panning:cursor-grabbing",
    gridline:
        "[stroke-dasharray:var(--charts-grid-dash)] [stroke-width:var(--charts-grid-width)] [stroke:var(--charts-grid)]",
    series: (state: ChartSeriesState<Types>) => colorOf(state.seriesId),
    line: "stroke-current [stroke-dasharray:var(--series-dash)] [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:var(--charts-line-width)]",
    brush: "fill-palette-accent/10 stroke-palette-accent",
    tickMark:
        "[stroke-width:var(--charts-axis-width)] [stroke:var(--charts-axis)]",
    tickLabel: "[fill:var(--charts-label)] [font-size:var(--charts-size)]",
    selectedPoint: (seriesId: Types["seriesId"]) =>
        `fill-current stroke-palette-base [r:var(--charts-point-radius)] [stroke-width:var(--charts-line-width)] ${colorOf(seriesId)}`,
    crosshairLine:
        "[stroke-dasharray:var(--charts-crosshair-dash)] [stroke-width:var(--charts-crosshair-width)] [stroke:var(--charts-crosshair)]",
    crosshairMarker: (state: ChartCrosshairState<Types>) =>
        `fill-palette-base stroke-current [r:var(--charts-point-radius)] [stroke-width:var(--charts-line-width)] ${colorOf(state.hover.target?.seriesId)}`,
    focusIndicator:
        "fill-none stroke-palette-ring [stroke-width:var(--charts-focus-width)]",
    tooltip:
        "palette-raised flex flex-col gap-0.5 whitespace-nowrap border border-palette-line bg-palette-base text-xs text-palette-contrast [border-radius:var(--charts-tooltip-radius)] [box-shadow:var(--charts-tooltip-shadow)] [padding:var(--charts-tooltip-py)_var(--charts-tooltip-px)]",
    tooltipSeries: (seriesId: Types["seriesId"]) =>
        `font-medium ${colorOf(seriesId)}`,
    tooltipDay: "text-palette-accent/85",
    tooltipValue: "tabular-nums",
    legend: "absolute end-3 top-2 flex gap-1",
    legendItem:
        "flex cursor-pointer items-center gap-1.5 px-2 py-0.5 text-xs text-palette-contrast transition-colors hover:bg-palette-soft focus-visible:outline-2 focus-visible:outline-palette-ring data-hidden:text-palette-accent/85 data-hidden:line-through [border-radius:var(--charts-legend-radius)] [transition-duration:var(--charts-motion)]",
    swatch: (seriesId: Types["seriesId"]) =>
        `size-2.5 bg-current [border-radius:var(--charts-swatch-radius)] ${colorOf(seriesId)}`,
    frame: "palette-raised relative h-72 w-full select-none border border-palette-line bg-palette-base text-palette-contrast [border-radius:var(--charts-radius)]",
    typos: "flex flex-col items-start gap-2",
    typoList: "m-0 flex list-none flex-col gap-2 p-0 text-sm",
    typo: "flex flex-col gap-1",
    code: "block border border-palette-line bg-palette-soft px-2 py-1 font-mono text-xs text-palette-contrast [overflow-wrap:anywhere] [border-radius:var(--charts-tooltip-radius)]",
    answer: "text-xs text-palette-accent/85",
};
