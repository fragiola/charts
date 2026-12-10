// How the accessible line chart looks. Colours are Fragiola palette roles; the chart's shapes are
// the theme's `--charts-*` tokens. The focus indicator and the plot's outline are the only signs
// of the keyboard focus: give them a contrast of their own.
import type { ChartSeriesState } from "@fragiola/charts-angular";

// a series' colour and its cue beside colour: the theme's dash for its place, which is `none`
// until a contrast theme (forced colours) leaves too few colours to tell the lines apart
const SERIES_COLOR: Record<string, string> = {
    lisbon: "[color:var(--charts-series-1-color)] [--series-dash:var(--charts-series-1-dash)]",
    porto: "[color:var(--charts-series-2-color)] [--series-dash:var(--charts-series-2-dash)]",
};
const colorOf = (seriesId: string) => SERIES_COLOR[seriesId] ?? "";

export const styles = {
    layout: "flex flex-col gap-3 p-4 [font-family:var(--charts-font)]",
    summary: "m-0 text-sm text-palette-accent/85",
    chart: "flex flex-col gap-3",
    frame: "palette-raised relative h-80 w-full select-none border border-palette-line bg-palette-base text-palette-contrast [border-radius:var(--charts-radius)]",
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
        `fill-current [r:var(--charts-point-radius)] ${colorOf(seriesId)}`,
    focusIndicator:
        "fill-none stroke-palette-contrast [stroke-width:var(--charts-focus-width)]",
    // visually hidden, always rendered: a screen reader knows the region before it speaks
    live: "sr-only",
    legend: "absolute end-3 top-2 flex gap-1",
    legendItem:
        "flex cursor-pointer items-center gap-1.5 px-2 py-0.5 text-xs text-palette-contrast transition-colors hover:bg-palette-soft focus-visible:outline-2 focus-visible:outline-palette-ring data-hidden:text-palette-accent/85 data-hidden:line-through [border-radius:var(--charts-legend-radius)] [transition-duration:var(--charts-motion)]",
    // the legend's sample of a series: a short line in its colour and its dash, so the legend
    // still says which line is which where a contrast theme leaves few colours
    swatch: (seriesId: string) => `h-2 w-5 shrink-0 ${colorOf(seriesId)}`,
    swatchLine:
        "stroke-current [stroke-dasharray:var(--series-dash)] [stroke-linecap:round] [stroke-width:var(--charts-line-width)]",
    keys: "text-sm text-palette-contrast",
    keysSummary: "cursor-pointer text-palette-accent/85",
    keysList:
        "m-0 mt-2 grid grid-cols-[max-content_1fr] items-center gap-x-4 gap-y-1.5",
    keysRow: "contents",
    keysTerm: "flex items-center gap-1",
    keysAction: "m-0 text-palette-accent/85",
    tableBar: "flex flex-wrap items-center gap-3",
    table: "palette-raised h-60 border border-palette-line bg-palette-base text-sm text-palette-contrast focus-visible:outline-2 focus-visible:outline-palette-ring [border-radius:var(--charts-radius)] [&_caption]:px-3 [&_caption]:py-1.5 [&_caption]:text-start [&_caption]:text-palette-accent/85 [&_table]:w-full [&_thead_th]:sticky [&_thead_th]:top-0 [&_thead_th]:bg-palette-soft [&_thead_th]:px-2 [&_thead_th]:py-1 [&_thead_th]:text-start [&_thead_th]:font-medium",
    numericHeader: "text-end!",
    // the header's button: the column's name, and the arrow of the order it is sorted in
    sort: "group inline-flex cursor-pointer items-center gap-1 px-1 font-medium hover:bg-palette-line/60 focus-visible:outline-2 focus-visible:outline-palette-ring [border-radius:var(--charts-legend-radius)]",
    sortAscending: "hidden group-data-[sorted=ascending]:inline",
    sortDescending: "hidden group-data-[sorted=descending]:inline",
    rowHeader: "px-3 text-start font-normal tabular-nums",
    numericCell: "px-3 text-end tabular-nums",
};
