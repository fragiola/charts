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
        "[&_[data-series-index='1']]:[--series-dash:var(--charts-series-1-dash)]",
        "[&_[data-series-index='2']]:[--series:var(--charts-series-2-color)]",
        "[&_[data-series-index='2']]:[--series-dash:var(--charts-series-2-dash)]",
    ].join(" "),
    plot: "outline-none [border-radius:var(--charts-radius)] data-focus-visible:outline-solid data-focus-visible:outline-palette-ring data-focus-visible:[outline-width:var(--charts-focus-width)] data-focus-visible:-outline-offset-2 cursor-crosshair",
    gridline:
        "[stroke-dasharray:var(--charts-grid-dash)] [stroke-width:var(--charts-grid-width)] [stroke:var(--charts-grid)]",
    series: [
        "[&_[data-charts-part=line]]:[stroke:var(--series)]",
        // the cue beside colour: the theme dashes each series' line under forced colours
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
    legend: [
        "absolute end-3 top-2 flex gap-1",
        "[&_[data-charts-part=legend-item]]:flex",
        "[&_[data-charts-part=legend-item]]:cursor-pointer",
        "[&_[data-charts-part=legend-item]]:items-center",
        "[&_[data-charts-part=legend-item]]:gap-1.5",
        "[&_[data-charts-part=legend-item]]:px-2",
        "[&_[data-charts-part=legend-item]]:py-0.5",
        "[&_[data-charts-part=legend-item]]:text-xs",
        "[&_[data-charts-part=legend-item]]:text-palette-contrast",
        "[&_[data-charts-part=legend-item]]:[border-radius:var(--charts-legend-radius)]",
        "[&_[data-charts-part=legend-item]:hover]:bg-palette-soft",
        "[&_[data-charts-part=legend-item]:focus-visible]:outline-2",
        "[&_[data-charts-part=legend-item]:focus-visible]:outline-palette-ring",
        "[&_[data-charts-part=legend-item][data-hidden]]:text-palette-accent/85",
        "[&_[data-charts-part=legend-item][data-hidden]]:line-through",
        "[&_[data-charts-part=legend-marker]]:size-2.5",
        "[&_[data-charts-part=legend-marker]]:[background:var(--series)]",
        "[&_[data-charts-part=legend-marker]]:[border-radius:var(--charts-swatch-radius)]",
    ].join(" "),
};
