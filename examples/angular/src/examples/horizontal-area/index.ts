import { Component } from "@angular/core";
import { CHART } from "@fragiola/charts-angular";
import { chartFormat } from "@fragiola/charts-angular/format";
import { styles } from "./styles";

// A horizontal area: `orientation: "horizontal"` makes the series run along y and measure on x,
// a profile of the sea's temperature by depth. It is never inferred: the series says it. Its rows
// come in the order of y (the depth), and the depth axis is `reversed` so the surface is at the
// top. The area fills from zero degrees, the x axis' zero; its curve, the hover, the crosshair
// and the keys follow the depth (Down walks deeper).

const profile = [
    { depth: 0, temperature: 24.5 },
    { depth: 25, temperature: 24.2 },
    { depth: 50, temperature: 23 },
    { depth: 75, temperature: 20.5 },
    { depth: 100, temperature: 17.8 },
    { depth: 150, temperature: 14.6 },
    { depth: 200, temperature: 12.4 },
    { depth: 300, temperature: 10.1 },
    { depth: 400, temperature: 8.6 },
    { depth: 500, temperature: 7.4 },
    { depth: 700, temperature: 5.8 },
    { depth: 1000, temperature: 4.3 },
];
const series = [
    {
        kind: "area",
        x: "temperature",
        y: "depth",
        orientation: "horizontal",
        curve: "monotone",
        id: "Temperature",
    },
] as const;
const axes = { y: { reversed: true } } as const;
const format = chartFormat({ locale: "en" });
/** room for the depths at the start */
const insets = { start: 56 };

@Component({
    selector: "app-horizontal-area",
    imports: [CHART],
    template: `
        <figure [class]="styles.figure">
            <figcaption [class]="styles.caption">Sea temperature by depth, °C over metres</figcaption>
            <div
                chartRoot
                [rows]="profile"
                [series]="series"
                [axes]="axes"
                [format]="format"
                [insets]="insets"
                [class]="styles.root"
            >
                <svg
                    chartPlot
                    aria-label="Sea temperature by depth, from the surface to 1,000 metres"
                    aria-roledescription="area chart"
                    [class]="styles.plot"
                >
                    <svg:g chartGridlines axisId="x" [lineClass]="styles.gridline" />
                    <svg:g chartSeries [class]="styles.series" />
                    <svg:g chartAxis axisId="x" [class]="styles.axis" />
                    <svg:g chartAxis axisId="y" [class]="styles.axis" />
                    <svg:g chartCrosshair [class]="styles.crosshair" />
                    <svg:rect chartFocusIndicator [class]="styles.focusIndicator" />
                    <svg:circle chartFocusIndicator r="6" [class]="styles.focusIndicator" />
                </svg>
                <div chartTooltip data-testid="tooltip" [class]="styles.tooltip"></div>
            </div>
        </figure>
    `,
})
export default class HorizontalArea {
    protected readonly styles = styles;
    protected readonly profile = profile;
    protected readonly series = series;
    protected readonly axes = axes;
    protected readonly format = format;
    protected readonly insets = insets;
}
