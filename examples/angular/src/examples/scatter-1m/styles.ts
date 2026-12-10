// How the chart looks. The points are painted on a canvas: its look is CSS custom properties on
// the canvas element (token mode), set by classes like any part's style. The theme sets the
// chart-wide ones (`--charts-point-size`, `--charts-point-shape`); `canvas` gives each series its
// colour.

const SERIES_COLOR: Record<string, string> = {
    north: "[color:var(--charts-series-1-color)]",
    east: "[color:var(--charts-series-2-color)]",
    south: "[color:var(--charts-series-3-color)]",
    west: "[color:var(--charts-series-4-color)]",
};
const colorOf = (seriesId: string) => SERIES_COLOR[seriesId] ?? "";

export const styles = {
    figure: "m-0 flex flex-col gap-3 p-4 [font-family:var(--charts-font)]",
    caption: "text-sm font-medium text-palette-contrast",
    root: "palette-raised relative h-96 w-full select-none border border-palette-line bg-palette-base text-palette-contrast [border-radius:var(--charts-radius)]",
    // the painter's per-series token is `--charts-series-<series id>-color`
    canvas: "[--charts-series-east-color:var(--charts-series-2-color)] [--charts-series-north-color:var(--charts-series-1-color)] [--charts-series-south-color:var(--charts-series-3-color)] [--charts-series-west-color:var(--charts-series-4-color)]",
    plot: "cursor-crosshair outline-none [border-radius:var(--charts-radius)] data-focus-visible:outline-solid data-focus-visible:outline-palette-ring data-focus-visible:[outline-width:var(--charts-focus-width)] data-focus-visible:-outline-offset-2 data-panning:cursor-grabbing",
    gridline:
        "[stroke-dasharray:var(--charts-grid-dash)] [stroke-width:var(--charts-grid-width)] [stroke:var(--charts-grid)]",
    tickMark:
        "[stroke-width:var(--charts-axis-width)] [stroke:var(--charts-axis)]",
    tickLabel: "[fill:var(--charts-label)] [font-size:var(--charts-size)]",
    crosshairMarker:
        "fill-none stroke-palette-contrast [stroke-width:var(--charts-focus-width)]",
    focusIndicator:
        "fill-none stroke-palette-ring [stroke-width:var(--charts-focus-width)]",
    tooltip:
        "palette-raised flex flex-col gap-0.5 whitespace-nowrap border border-palette-line bg-palette-base text-xs text-palette-contrast [border-radius:var(--charts-tooltip-radius)] [box-shadow:var(--charts-tooltip-shadow)] [padding:var(--charts-tooltip-py)_var(--charts-tooltip-px)]",
    tooltipSeries: (seriesId: string) => `font-medium ${colorOf(seriesId)}`,
    tooltipValue: "tabular-nums",
    live: "sr-only",
};
