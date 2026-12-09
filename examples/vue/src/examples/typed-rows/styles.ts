// How the chart looks. A series' colour is keyed by the registry's ids, so a field added to the
// spec and forgotten here does not compile; the bars take it by `data-series-id`. Colours are
// Fragiola palette roles and the theme's `--charts-*` tokens, so the same markup takes five looks.
import type { Types } from "./chart";

const SERIES_COLOR: Record<Types["seriesId"], string> = {
    online: "[color:var(--charts-series-1-color)]",
    stores: "[color:var(--charts-series-2-color)]",
};

export const styles = {
    figure: "m-0 flex flex-col gap-3 p-4 text-palette-contrast [font-family:var(--charts-font)]",
    caption: "text-sm font-medium text-palette-contrast",
    root: [
        "flex flex-col gap-3",
        "[&_[data-series-id=online]]:[--series:var(--charts-series-1-color)]",
        "[&_[data-series-id=stores]]:[--series:var(--charts-series-2-color)]",
    ].join(" "),
    bar: "flex flex-wrap items-center gap-3",
    picked: "text-sm tabular-nums text-palette-contrast",
    frame: "palette-raised relative h-72 w-full select-none border border-palette-line bg-palette-base [border-radius:var(--charts-radius)]",
    plot: "outline-none [border-radius:var(--charts-radius)] data-focus-visible:outline-solid data-focus-visible:outline-palette-ring data-focus-visible:[outline-width:var(--charts-focus-width)] data-focus-visible:-outline-offset-2",
    gridline:
        "[stroke-dasharray:var(--charts-grid-dash)] [stroke-width:var(--charts-grid-width)] [stroke:var(--charts-grid)]",
    series: [
        "[&_[data-charts-part=bar]]:cursor-pointer",
        "[&_[data-charts-part=bar]]:[fill:var(--series)]",
        "[&_[data-charts-part=bar]]:[fill-opacity:var(--charts-bar-opacity)]",
        "[&_[data-charts-part=bar]]:[rx:var(--charts-bar-radius)]",
        "[&_[data-charts-part=bar][data-hovered]]:[fill-opacity:1]",
        "[&_[data-charts-part=bar][data-selected]]:[fill-opacity:1]",
        "[&_[data-charts-part=bar][data-selected]]:stroke-palette-contrast",
        "[&_[data-charts-part=bar][data-selected]]:[stroke-width:2]",
    ].join(" "),
    axis: [
        "[&_[data-charts-part=axis-line]]:[stroke:var(--charts-axis)]",
        "[&_[data-charts-part=axis-line]]:[stroke-width:var(--charts-axis-width)]",
        "[&_[data-charts-part=axis-tick-mark]]:[stroke:var(--charts-axis)]",
        "[&_[data-charts-part=axis-tick-mark]]:[stroke-width:var(--charts-axis-width)]",
        "[&_[data-charts-part=axis-tick-label]]:[fill:var(--charts-label)]",
        "[&_[data-charts-part=axis-tick-label]]:[font-size:var(--charts-size)]",
    ].join(" "),
    focusIndicator:
        "fill-none stroke-palette-ring [stroke-width:var(--charts-focus-width)]",
    legend: "absolute end-3 top-2 flex gap-1",
    legendItem:
        "flex cursor-pointer items-center gap-1.5 px-2 py-0.5 text-xs text-palette-contrast transition-colors hover:bg-palette-soft focus-visible:outline-2 focus-visible:outline-palette-ring data-hidden:text-palette-accent/85 data-hidden:line-through [border-radius:var(--charts-legend-radius)] [transition-duration:var(--charts-motion)]",
    swatch: (seriesId: Types["seriesId"]) =>
        `size-2.5 bg-current [border-radius:var(--charts-swatch-radius)] ${SERIES_COLOR[seriesId]}`,
};
