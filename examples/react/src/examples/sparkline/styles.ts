// How the table and its sparklines look. A sparkline is a chart with no axis, no gridline and no
// inset: its root is the size of the cell's text, its line the series' colour from the theme
// (`data-series-index`). Colours are Fragiola palette roles and the theme's `--charts-*` tokens,
// so the same markup takes five looks. Swap these for your own CSS.
export const styles = {
    figure: "m-0 flex flex-col gap-3 p-4 [font-family:var(--charts-font)]",
    caption: "pb-2 text-start text-sm font-medium text-palette-contrast",
    table: "palette-raised w-full border-collapse border border-palette-line bg-palette-base text-sm text-palette-contrast",
    head: "border-b border-palette-line px-3 py-2 text-start text-xs font-medium text-palette-accent/85",
    name: "px-3 py-2 text-start font-medium",
    cell: "px-3 py-2",
    numbers: "px-3 py-2 text-xs text-palette-accent/85 tabular-nums",
    row: "border-b border-palette-line last:border-b-0",
    root: [
        "relative h-8 w-40 select-none",
        "[&_[data-series-index='1']]:[--series:var(--charts-series-1-color)]",
    ].join(" "),
    plot: "overflow-visible outline-none data-focus-visible:outline-solid data-focus-visible:outline-palette-ring data-focus-visible:[outline-width:var(--charts-focus-width)] data-focus-visible:outline-offset-2",
    series: [
        "[&_[data-charts-part=line]]:[stroke:var(--series)]",
        "[&_[data-charts-part=line]]:[stroke-width:1.5]",
        "[&_[data-charts-part=line]]:[stroke-linecap:round]",
        "[&_[data-charts-part=line]]:[stroke-linejoin:round]",
    ].join(" "),
};
