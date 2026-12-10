// How the chart looks. The parts with no children render bare elements, so each part's class
// styles what it holds by its `data-charts-part`; a series' colour is the theme's, by the
// series' place (`data-series-index`). Colours are Fragiola palette roles and the theme's
// `--charts-*` tokens, so the same markup takes five looks. Swap these for your own CSS.
export const styles = {
    figure: "m-0 flex flex-col gap-3 p-4 [font-family:var(--charts-font)]",
    caption: "text-sm font-medium text-palette-contrast",
    root: [
        "palette-raised relative w-full select-none border border-palette-line bg-palette-base text-palette-contrast [border-radius:var(--charts-radius)] h-80",
        "[&_[data-series-index='1']]:[--series:var(--charts-series-1-color)]",
    ].join(" "),
    plot: "outline-none [border-radius:var(--charts-radius)] data-focus-visible:outline-solid data-focus-visible:outline-palette-ring data-focus-visible:[outline-width:var(--charts-focus-width)] data-focus-visible:-outline-offset-2",
    gridline:
        "[stroke-dasharray:var(--charts-grid-dash)] [stroke-width:var(--charts-grid-width)] [stroke:var(--charts-grid)]",
    series: [
        "[&_[data-charts-part=line]]:[stroke:var(--series)]",
        "[&_[data-charts-part=line]]:[stroke-width:var(--charts-line-width)]",
        "[&_[data-charts-part=line]]:[stroke-linecap:round]",
        "[&_[data-charts-part=line]]:[stroke-linejoin:round]",
    ].join(" "),
    // an annotation's shape by its kind, and hidden when panned out of the plot
    annotation: [
        "[&_[data-kind=band]]:fill-palette-contrast/8",
        "[&_[data-kind=line]]:stroke-palette-accent",
        "[&_[data-kind=line]]:[stroke-width:var(--charts-line-width)]",
        "[&_[data-kind=line]]:[stroke-dasharray:6_4]",
        "[&_[data-kind=point]]:fill-palette-base",
        "[&_[data-kind=point]]:stroke-palette-accent",
        "[&_[data-kind=point]]:[stroke-width:var(--charts-line-width)]",
        "[&_[data-kind=point]]:[r:calc(var(--charts-point-radius)*1.5)]",
        "[&:has([data-charts-part=annotation]:not([data-in-plot]))]:hidden",
    ].join(" "),
    // the app's words: beside a line's end, over a band's corner, above a note
    label: [
        "fill-palette-contrast [font-size:var(--charts-size)]",
        "[&[data-label=line]]:[dominant-baseline:middle] [&[data-label=line]]:translate-x-1",
        "[&[data-label=band]]:-translate-y-1",
        "[&[data-label=point]]:[text-anchor:middle] [&[data-label=point]]:-translate-y-3",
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
    tooltip: [
        "palette-raised flex min-w-28 flex-col gap-0.5 whitespace-nowrap border border-palette-line bg-palette-base text-xs text-palette-contrast [border-radius:var(--charts-tooltip-radius)] [box-shadow:var(--charts-tooltip-shadow)] [padding:var(--charts-tooltip-py)_var(--charts-tooltip-px)]",
        "[&_[data-charts-part=tooltip-title]]:text-palette-accent/85",
        "[&_[data-charts-part=tooltip-item]]:flex",
        "[&_[data-charts-part=tooltip-item]]:items-center",
        "[&_[data-charts-part=tooltip-item]]:gap-1.5",
        "[&_[data-charts-part=tooltip-marker]]:size-2",
        "[&_[data-charts-part=tooltip-marker]]:[background:var(--series)]",
        "[&_[data-charts-part=tooltip-marker]]:[border-radius:var(--charts-swatch-radius)]",
        "[&_[data-charts-part=tooltip-value]]:ms-auto",
        "[&_[data-charts-part=tooltip-value]]:ps-3",
        "[&_[data-charts-part=tooltip-value]]:font-medium",
        "[&_[data-charts-part=tooltip-value]]:tabular-nums",
    ].join(" "),
    button: "self-start border border-palette-line bg-palette-base px-3 py-1 text-sm text-palette-contrast hover:bg-palette-soft focus-visible:outline-2 focus-visible:outline-palette-ring aria-pressed:bg-palette-soft [border-radius:var(--charts-legend-radius)]",
};
