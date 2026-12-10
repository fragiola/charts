// How the live chart looks. Colours are Fragiola palette roles; the chart's shapes are the
// theme's `--charts-*` tokens.
export const styles = {
    // the root is not the frame: it also holds the controls
    root: "flex flex-col gap-3 p-4 text-palette-contrast [font-family:var(--charts-font)]",
    bar: "flex flex-wrap items-center gap-2",
    follow: "text-sm font-medium text-palette-accent/85 data-following:text-palette-contrast",
    status: "ms-auto text-sm text-palette-accent/85 tabular-nums",
    frame: "palette-raised relative h-80 w-full select-none border border-palette-line bg-palette-base text-palette-contrast [border-radius:var(--charts-radius)]",
    plot: "cursor-crosshair outline-none [border-radius:var(--charts-radius)] data-focus-visible:outline-solid data-focus-visible:outline-palette-ring data-focus-visible:[outline-width:var(--charts-focus-width)] data-focus-visible:-outline-offset-2 data-panning:cursor-grabbing",
    gridline:
        "[stroke-dasharray:var(--charts-grid-dash)] [stroke-width:var(--charts-grid-width)] [stroke:var(--charts-grid)]",
    series: "[color:var(--charts-series-1-color)]",
    line: "stroke-current [stroke-linejoin:round] [stroke-width:var(--charts-line-width)]",
    tickMark:
        "[stroke-width:var(--charts-axis-width)] [stroke:var(--charts-axis)]",
    tickLabel: "[fill:var(--charts-label)] [font-size:var(--charts-size)]",
    selectedPoint:
        "fill-current [color:var(--charts-series-2-color)] [r:var(--charts-point-radius)]",
    crosshairLine:
        "[stroke-dasharray:var(--charts-crosshair-dash)] [stroke-width:var(--charts-crosshair-width)] [stroke:var(--charts-crosshair)]",
    crosshairMarker:
        "fill-palette-base stroke-current [color:var(--charts-series-1-color)] [r:var(--charts-point-radius)] [stroke-width:var(--charts-line-width)]",
    focusIndicator:
        "fill-none stroke-palette-ring [stroke-width:var(--charts-focus-width)]",
    tooltip:
        "palette-raised flex flex-col gap-0.5 whitespace-nowrap border border-palette-line bg-palette-base text-xs text-palette-contrast [border-radius:var(--charts-tooltip-radius)] [box-shadow:var(--charts-tooltip-shadow)] [padding:var(--charts-tooltip-py)_var(--charts-tooltip-px)]",
    tooltipTime: "text-palette-accent/85",
    tooltipValue: "tabular-nums",
    // visually hidden, always rendered: a screen reader knows the region before it speaks
    live: "sr-only",
};
