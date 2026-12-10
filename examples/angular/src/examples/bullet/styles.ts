// How the chart looks. The parts with no children render bare elements, so each part's class
// styles what it holds by its `data-charts-part`; a series' colour is the theme's, by the
// series' place (`data-series-index`). Colours are Fragiola palette roles and the theme's
// `--charts-*` tokens, so the same markup takes five looks. Swap these for your own CSS.
export const styles = {
    figure: "m-0 flex flex-col gap-3 p-4 [font-family:var(--charts-font)]",
    caption: "text-sm font-medium text-palette-contrast",
    root: [
        "palette-raised relative w-full select-none border border-palette-line bg-palette-base text-palette-contrast [border-radius:var(--charts-radius)]",
        "[&_[data-series-index='1']]:[--series:var(--charts-series-1-color)]",
        "[&_[data-series-index='2']]:[--series:var(--palette-contrast)]",
    ].join(" "),
    plot: "outline-none [border-radius:var(--charts-radius)] data-focus-visible:outline-solid data-focus-visible:outline-palette-ring data-focus-visible:[outline-width:var(--charts-focus-width)] data-focus-visible:-outline-offset-2",
    gridline:
        "[stroke-dasharray:var(--charts-grid-dash)] [stroke-width:var(--charts-grid-width)] [stroke:var(--charts-grid)]",
    // the qualitative ranges, darker as they get better: under the bars
    range: [
        "[&[data-annotation-id=poor]]:fill-palette-contrast/20",
        "[&[data-annotation-id=fair]]:fill-palette-contrast/12",
        "[&[data-annotation-id=good]]:fill-palette-contrast/6",
    ].join(" "),
    // a thin bar inside its row, and the target's tick across it
    series: [
        "[&_[data-charts-part=bar]]:[fill:var(--series)]",
        "[&_[data-charts-part=bar]]:[transform-box:fill-box] [&_[data-charts-part=bar]]:origin-center [&_[data-charts-part=bar]]:scale-y-[0.4]",
        "[&_[data-charts-part=bar][data-hovered]]:[fill-opacity:0.85]",
        "[&_[data-charts-part=rule]]:[stroke:var(--series)]",
        "[&_[data-charts-part=rule]]:[stroke-width:calc(var(--charts-line-width)*1.5)]",
        "[&_[data-charts-part=rule][data-hovered]]:[stroke-width:calc(var(--charts-line-width)*2.5)]",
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
};
