// How the three charts look. Colours are Fragiola palette roles; the shapes are the theme's
// `--charts-*` tokens. The second chart is narrower and has wider margins on purpose: the
// crosshairs line up by day, not by pixel.

/** a chart's colour, by its place among the three */
const SERIES = [
    "[color:var(--charts-series-2-color)]",
    "[color:var(--charts-series-1-color)]",
    "[color:var(--charts-series-3-color)]",
];
const WIDTH = ["w-full", "w-full", "w-3/4"];

export const styles = {
    layout: "flex flex-col gap-3 p-4 [font-family:var(--charts-font)]",
    root: (index: number) =>
        `palette-raised relative h-40 select-none border border-palette-line bg-palette-base text-palette-contrast [border-radius:var(--charts-radius)] ${WIDTH[index] ?? "w-full"}`,
    plot: "cursor-crosshair outline-none [border-radius:var(--charts-radius)] data-focus-visible:outline-solid data-focus-visible:outline-palette-ring data-focus-visible:[outline-width:var(--charts-focus-width)] data-focus-visible:-outline-offset-2 data-panning:cursor-grabbing",
    name: "pointer-events-none absolute end-3 top-1.5 text-xs font-medium text-palette-accent/85",
    gridline:
        "[stroke-dasharray:var(--charts-grid-dash)] [stroke-width:var(--charts-grid-width)] [stroke:var(--charts-grid)]",
    series: (index: number) => SERIES[index] ?? "",
    line: "stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:var(--charts-line-width)]",
    tickMark:
        "[stroke-width:var(--charts-axis-width)] [stroke:var(--charts-axis)]",
    tickLabel: "[fill:var(--charts-label)] [font-size:var(--charts-size)]",
    crosshairLine:
        "[stroke-dasharray:var(--charts-crosshair-dash)] [stroke-width:var(--charts-crosshair-width)] [stroke:var(--charts-crosshair)]",
    crosshairMarker: (index: number) =>
        `fill-palette-base stroke-current [r:var(--charts-point-radius)] [stroke-width:var(--charts-line-width)] ${SERIES[index] ?? ""}`,
    focusIndicator:
        "fill-none stroke-palette-ring [stroke-width:var(--charts-focus-width)]",
    tooltip:
        "palette-raised flex flex-col gap-0.5 whitespace-nowrap border border-palette-line bg-palette-base text-xs text-palette-contrast [border-radius:var(--charts-tooltip-radius)] [box-shadow:var(--charts-tooltip-shadow)] [padding:var(--charts-tooltip-py)_var(--charts-tooltip-px)]",
    tooltipDay: "text-palette-accent/85",
    tooltipValue: "tabular-nums",
};
