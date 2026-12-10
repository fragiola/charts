// How the chart and its tooltip look. Colours are Fragiola palette roles; the shapes are the
// theme's `--charts-*` tokens. The tooltip is ordinary HTML: a small table, laid out like any
// other, with `data-side` (where the part placed it) and `data-target` (the row under the
// pointer) to style from.
import type { ChartSeriesState } from "@fragiola/charts-angular";

const SERIES_COLOR: Record<string, string> = {
    core: "[color:var(--charts-series-1-color)] [--series-dash:var(--charts-series-1-dash)]",
    cloud: "[color:var(--charts-series-2-color)] [--series-dash:var(--charts-series-2-dash)]",
    support:
        "[color:var(--charts-series-3-color)] [--series-dash:var(--charts-series-3-dash)]",
};
const colorOf = (seriesId: string) => SERIES_COLOR[seriesId] ?? "";

export const styles = {
    figure: "m-0 flex flex-col gap-3 p-4 [font-family:var(--charts-font)]",
    caption: "text-sm font-medium text-palette-contrast",
    root: "palette-raised relative h-80 w-full select-none border border-palette-line bg-palette-base text-palette-contrast [border-radius:var(--charts-radius)]",
    plot: "cursor-crosshair outline-none [border-radius:var(--charts-radius)] data-focus-visible:outline-solid data-focus-visible:outline-palette-ring data-focus-visible:[outline-width:var(--charts-focus-width)] data-focus-visible:-outline-offset-2 data-panning:cursor-grabbing",
    gridline:
        "[stroke-dasharray:var(--charts-grid-dash)] [stroke-width:var(--charts-grid-width)] [stroke:var(--charts-grid)]",
    series: (state: ChartSeriesState) => colorOf(state.seriesId),
    line: "stroke-current [stroke-dasharray:var(--series-dash)] [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:var(--charts-line-width)]",
    axisLine:
        "[stroke-width:var(--charts-axis-width)] [stroke:var(--charts-axis)]",
    tickLabel: "[fill:var(--charts-label)] [font-size:var(--charts-size)]",
    // the crosshair draws its default structure: a line, and a marker per point of the scope
    crosshair: [
        "[&_[data-charts-part=crosshair-line]]:[stroke:var(--charts-crosshair)]",
        "[&_[data-charts-part=crosshair-line]]:[stroke-width:var(--charts-crosshair-width)]",
        "[&_[data-charts-part=crosshair-line]]:[stroke-dasharray:var(--charts-crosshair-dash)]",
        "[&_[data-charts-part=crosshair-marker]]:fill-palette-base",
        "[&_[data-charts-part=crosshair-marker]]:stroke-current",
        "[&_[data-charts-part=crosshair-marker]]:[stroke-width:var(--charts-line-width)]",
        "[&_[data-charts-part=crosshair-marker]]:[r:var(--charts-point-radius)]",
        "[&_[data-series-index='1']]:[color:var(--charts-series-1-color)]",
        "[&_[data-series-index='2']]:[color:var(--charts-series-2-color)]",
        "[&_[data-series-index='3']]:[color:var(--charts-series-3-color)]",
    ].join(" "),
    focusIndicator:
        "fill-none stroke-palette-ring [stroke-width:var(--charts-focus-width)]",
    // the edge towards the anchor is the thick one, whichever side the part chose
    tooltip:
        "palette-raised flex min-w-44 flex-col gap-1.5 whitespace-nowrap border border-palette-line bg-palette-base text-xs text-palette-contrast [border-radius:var(--charts-tooltip-radius)] [box-shadow:var(--charts-tooltip-shadow)] [padding:var(--charts-tooltip-py)_var(--charts-tooltip-px)] data-[side=bottom]:border-t-2 data-[side=bottom]:border-t-palette-accent data-[side=top]:border-b-2 data-[side=top]:border-b-palette-accent",
    tooltipTitle: "font-medium text-palette-contrast",
    tooltipTable: "w-full border-collapse",
    tooltipRow:
        "text-palette-accent/85 data-target:font-semibold data-target:text-palette-contrast",
    tooltipName:
        "flex items-center gap-1.5 py-0.5 pe-4 text-start [font-weight:inherit]",
    tooltipValue: "py-0.5 text-end tabular-nums",
    tooltipShare: "py-0.5 ps-3 text-end tabular-nums text-palette-accent/85",
    tooltipTotal:
        "border-t border-palette-line font-medium text-palette-contrast",
    swatch: (seriesId: string) =>
        `size-2 shrink-0 bg-current [border-radius:var(--charts-swatch-radius)] ${colorOf(seriesId)}`,
};
