// How the chart and its legend look. Colours are Fragiola palette roles and the theme's
// `--charts-*` tokens. A series' colour comes from its place (`data-series-index`), which the
// series' marks, the crosshair's markers and the legend's items all carry: one rule on the root
// colours the three.
export const styles = {
    figure: "m-0 flex flex-col gap-3 p-4 [font-family:var(--charts-font)]",
    caption: "text-sm font-medium text-palette-contrast",
    // the root lays out the frame and the legend; the frame is what the plot fills
    root: [
        "flex w-full flex-wrap items-start gap-4 text-palette-contrast",
        "[&_[data-series-index='1']]:[--series:var(--charts-series-1-color)]",
        "[&_[data-series-index='1']]:[--series-dash:var(--charts-series-1-dash)]",
        "[&_[data-series-index='2']]:[--series:var(--charts-series-2-color)]",
        "[&_[data-series-index='2']]:[--series-dash:var(--charts-series-2-dash)]",
        "[&_[data-series-index='3']]:[--series:var(--charts-series-3-color)]",
        "[&_[data-series-index='3']]:[--series-dash:var(--charts-series-3-dash)]",
    ].join(" "),
    frame: "palette-raised relative h-80 min-w-64 flex-1 select-none border border-palette-line bg-palette-base [border-radius:var(--charts-radius)]",
    plot: "cursor-crosshair outline-none [border-radius:var(--charts-radius)] data-focus-visible:outline-solid data-focus-visible:outline-palette-ring data-focus-visible:[outline-width:var(--charts-focus-width)] data-focus-visible:-outline-offset-2 data-panning:cursor-grabbing",
    gridline:
        "[stroke-dasharray:var(--charts-grid-dash)] [stroke-width:var(--charts-grid-width)] [stroke:var(--charts-grid)]",
    // the lines behind the entry being pointed at fade; the motion is the theme's
    series: (dimmed: boolean) =>
        [
            "transition-opacity [transition-duration:var(--charts-motion)]",
            dimmed ? "opacity-25" : "",
            "[&_[data-charts-part=line]]:[stroke:var(--series)]",
            "[&_[data-charts-part=line]]:[stroke-dasharray:var(--series-dash)]",
            "[&_[data-charts-part=line]]:[stroke-width:var(--charts-line-width)]",
            "[&_[data-charts-part=line]]:[stroke-linecap:round]",
            "[&_[data-charts-part=line]]:[stroke-linejoin:round]",
        ].join(" "),
    axis: [
        "[&_[data-charts-part=axis-line]]:[stroke:var(--charts-axis)]",
        "[&_[data-charts-part=axis-line]]:[stroke-width:var(--charts-axis-width)]",
        "[&_[data-charts-part=axis-tick-mark]]:[stroke:var(--charts-axis)]",
        "[&_[data-charts-part=axis-tick-mark]]:[stroke-width:var(--charts-axis-width)]",
        "[&_[data-charts-part=axis-tick-label]]:[fill:var(--charts-label)]",
        "[&_[data-charts-part=axis-tick-label]]:[font-size:var(--charts-size)]",
    ].join(" "),
    crosshair: [
        "[&_[data-charts-part=crosshair-line]]:[stroke:var(--charts-crosshair)]",
        "[&_[data-charts-part=crosshair-line]]:[stroke-width:var(--charts-crosshair-width)]",
        "[&_[data-charts-part=crosshair-line]]:[stroke-dasharray:var(--charts-crosshair-dash)]",
        "[&_[data-charts-part=crosshair-marker]]:fill-palette-base",
        "[&_[data-charts-part=crosshair-marker]]:[stroke:var(--series)]",
        "[&_[data-charts-part=crosshair-marker]]:[stroke-width:var(--charts-line-width)]",
        "[&_[data-charts-part=crosshair-marker]]:[r:var(--charts-point-radius)]",
    ].join(" "),
    focusIndicator:
        "fill-none stroke-palette-ring [stroke-width:var(--charts-focus-width)]",
    side: "flex w-56 flex-col items-start gap-3",
    legend: "flex w-full flex-col gap-1",
    entry: "flex items-center gap-1",
    item: "flex min-w-0 flex-1 cursor-pointer items-center gap-2 px-2 py-1 text-start text-sm text-palette-contrast transition-colors hover:bg-palette-soft focus-visible:outline-2 focus-visible:outline-palette-ring data-hidden:text-palette-accent/85 [border-radius:var(--charts-legend-radius)] [transition-duration:var(--charts-motion)]",
    // a hidden series' swatch is an outline: the state shows without relying on the strike alone
    swatch: "size-2.5 shrink-0 border-2 [background:var(--series)] [border-color:var(--series)] [border-radius:var(--charts-swatch-radius)] in-data-hidden:bg-transparent",
    name: "flex-1 in-data-hidden:line-through",
    value: "tabular-nums text-palette-accent/85",
};
