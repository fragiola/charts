// How the chart and its table look. Colours are Fragiola palette roles; the chart's shapes are
// the theme's `--charts-*` tokens. The table is a native `table` inside a scrolling `div`: the
// height, the sticky header and the focus ring of that `div` are the app's to give.
import type { ChartSeriesState } from "@fragiola/charts-angular";

const SERIES_COLOR: Record<string, string> = {
    coast: "[color:var(--charts-series-1-color)] [--series-dash:var(--charts-series-1-dash)]",
    valley: "[color:var(--charts-series-2-color)] [--series-dash:var(--charts-series-2-dash)]",
    peak: "[color:var(--charts-series-3-color)] [--series-dash:var(--charts-series-3-dash)]",
};
const colorOf = (seriesId: string) => SERIES_COLOR[seriesId] ?? "";

export const styles = {
    // the root is not the frame: it also holds the table
    root: "flex flex-col gap-3 p-4 text-palette-contrast [font-family:var(--charts-font)]",
    frame: "palette-raised relative h-64 w-full select-none border border-palette-line bg-palette-base text-palette-contrast [border-radius:var(--charts-radius)]",
    plot: "outline-none [border-radius:var(--charts-radius)] data-focus-visible:outline-solid data-focus-visible:outline-palette-ring data-focus-visible:[outline-width:var(--charts-focus-width)] data-focus-visible:-outline-offset-2",
    gridline:
        "[stroke-dasharray:var(--charts-grid-dash)] [stroke-width:var(--charts-grid-width)] [stroke:var(--charts-grid)]",
    series: (state: ChartSeriesState) => colorOf(state.seriesId),
    line: "stroke-current [stroke-dasharray:var(--series-dash)] [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:var(--charts-line-width)]",
    point: "fill-palette-base stroke-current [r:var(--charts-point-radius)] [stroke-width:var(--charts-line-width)]",
    tickMark:
        "[stroke-width:var(--charts-axis-width)] [stroke:var(--charts-axis)]",
    tickLabel: "[fill:var(--charts-label)] [font-size:var(--charts-size)]",
    focusIndicator:
        "fill-none stroke-palette-ring [stroke-width:var(--charts-focus-width)]",
    legend: "absolute end-3 top-2 flex gap-1",
    legendItem:
        "flex cursor-pointer items-center gap-1.5 px-2 py-0.5 text-xs text-palette-contrast transition-colors hover:bg-palette-soft focus-visible:outline-2 focus-visible:outline-palette-ring data-hidden:text-palette-accent/85 data-hidden:line-through [border-radius:var(--charts-legend-radius)] [transition-duration:var(--charts-motion)]",
    swatch: (seriesId: string) =>
        `size-2.5 bg-current [border-radius:var(--charts-swatch-radius)] ${colorOf(seriesId)}`,
    bar: "flex flex-wrap items-center gap-2",
    table: "palette-raised h-64 border border-palette-line bg-palette-base text-sm text-palette-contrast focus-visible:outline-2 focus-visible:outline-palette-ring [border-radius:var(--charts-radius)] [&_caption]:px-3 [&_caption]:py-1.5 [&_caption]:text-start [&_caption]:text-palette-accent/85 [&_table]:w-full [&_thead_th]:sticky [&_thead_th]:top-0 [&_thead_th]:bg-palette-soft [&_thead_th]:px-2 [&_thead_th]:py-1 [&_thead_th]:text-start [&_thead_th]:font-medium",
    numericHeader: "text-end!",
    // the header's button: the column's name, and the arrow of the order it is sorted in
    sort: "group inline-flex cursor-pointer items-center gap-1 px-1 font-medium hover:bg-palette-line/60 focus-visible:outline-2 focus-visible:outline-palette-ring [border-radius:var(--charts-legend-radius)]",
    sortAscending: "hidden group-data-[sorted=ascending]:inline",
    sortDescending: "hidden group-data-[sorted=descending]:inline",
    rowHeader: "px-3 text-start font-normal tabular-nums",
    numericCell: "px-3 text-end tabular-nums",
    missing: "text-palette-accent/85",
};
