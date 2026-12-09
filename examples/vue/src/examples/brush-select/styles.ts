// How the chart looks. The parts with no children render bare elements, so each part's class
// styles what it holds by its `data-charts-part`; a selected point is told apart by its
// `data-selected` (a ring and a larger radius, not only a colour). Colours are Fragiola palette
// roles and the theme's `--charts-*` tokens, so the same markup takes five looks.
export const styles = {
    figure: "m-0 flex flex-col gap-3 p-4 text-palette-contrast [font-family:var(--charts-font)]",
    caption: "text-sm font-medium text-palette-contrast",
    root: [
        "flex flex-col gap-3",
        "[&_[data-series-index='1']]:[--series:var(--charts-series-1-color)]",
    ].join(" "),
    bar: "flex flex-wrap items-center gap-3",
    count: "text-sm tabular-nums text-palette-contrast",
    frame: "palette-raised relative h-80 w-full select-none border border-palette-line bg-palette-base [border-radius:var(--charts-radius)]",
    plot: "cursor-crosshair outline-none [border-radius:var(--charts-radius)] data-brushing:cursor-crosshair data-focus-visible:outline-solid data-focus-visible:outline-palette-ring data-focus-visible:[outline-width:var(--charts-focus-width)] data-focus-visible:-outline-offset-2",
    gridline:
        "[stroke-dasharray:var(--charts-grid-dash)] [stroke-width:var(--charts-grid-width)] [stroke:var(--charts-grid)]",
    series: [
        "[&_[data-charts-part=point]]:[fill:var(--series)]",
        "[&_[data-charts-part=point]]:[fill-opacity:0.55]",
        "[&_[data-charts-part=point]]:[r:var(--charts-point-radius)]",
        "[&_[data-charts-part=point][data-selected]]:[fill-opacity:1]",
        "[&_[data-charts-part=point][data-selected]]:stroke-palette-contrast",
        "[&_[data-charts-part=point][data-selected]]:[stroke-width:1.5]",
        "[&_[data-charts-part=point][data-selected]]:[r:calc(var(--charts-point-radius)+1.5px)]",
    ].join(" "),
    axis: [
        "[&_[data-charts-part=axis-line]]:[stroke:var(--charts-axis)]",
        "[&_[data-charts-part=axis-line]]:[stroke-width:var(--charts-axis-width)]",
        "[&_[data-charts-part=axis-tick-mark]]:[stroke:var(--charts-axis)]",
        "[&_[data-charts-part=axis-tick-mark]]:[stroke-width:var(--charts-axis-width)]",
        "[&_[data-charts-part=axis-tick-label]]:[fill:var(--charts-label)]",
        "[&_[data-charts-part=axis-tick-label]]:[font-size:var(--charts-size)]",
    ].join(" "),
    brush: "cursor-grab fill-palette-accent/10 stroke-palette-accent data-brushing:cursor-grabbing",
    focusIndicator:
        "fill-none stroke-palette-ring [stroke-width:var(--charts-focus-width)]",
};
