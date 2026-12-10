# @fragiola/charts-angular

The Angular adapter of [Fragiola Charts](https://fragiola.com/charts): composable, headless
primitives as directives on your own elements (`[chartRoot]`, `[chartPlot]`, `[chartSeries]`,
`[chartLine]`, `[chartArea]`, `*chartBars`, `*chartPoints`, `[chartAxis]`, `*chartAxisTicks`,
`[chartGridlines]`, `[chartTooltip]`, `[chartCrosshair]`, `[chartBrush]`, `[chartBrushHandle]`,
`[chartLegend]`, `[chartEmpty]`, `[chartFocusIndicator]`, `[chartLiveRegion]`, `[chartDataTable]`,
...) and injection
functions (`injectChart`, `injectChartRef`, `injectChartSelector`, `injectChartSeries`,
`injectChartAxis`, `injectChartHover`, `injectChartLegendItem`, `injectChartSummary`, ...) over
`@fragiola/charts`, which it re-exports whole. The parts render SVG (or paint on a canvas, with
WebGL or in a worker, from the opt-in `/canvas`, `/webgl` and `/worker` entries; `/format` writes
values with `Intl`) with the same contract as the React package: the same elements, `data-*` attributes, state, keyboard and ARIA. Written for
Angular 22 without zone.js: signals, `OnPush`, standalone. It ships no CSS, no text and no
accessible names of its own: every mark is yours to style, through `class`, `style` and `data-*`.

```sh
pnpm add @fragiola/charts-angular @angular/core
```

## A chart in a few lines

Give the root an array of objects and one entry per series. The scales, the axes (`"x"` and
`"y"`), the domains and the ticks are inferred, and a part with no content of yours draws its
default structure:

```ts
import { Component } from "@angular/core";
import { CHART, type SeriesSpec } from "@fragiola/charts-angular";

@Component({
    selector: "app-sales",
    imports: [CHART],
    template: `
        <div chartRoot [rows]="sales" [series]="series" [aspect]="2">
            <svg chartPlot aria-label="Revenue per month" aria-roledescription="line chart">
                <svg:g chartGridlines axisId="y" />
                <svg:g chartSeries />
                <svg:g chartAxis axisId="x" />
                <svg:g chartAxis axisId="y" />
                <svg:g chartCrosshair />
                <svg:circle chartFocusIndicator r="6" />
            </svg>
            <div chartTooltip></div>
        </div>
    `,
})
export class Sales {
    readonly sales = [
        { month: "Jan", revenue: 42 },
        { month: "Feb", revenue: 48 },
        { month: "Mar", revenue: 45 },
    ];
    readonly series: SeriesSpec[] = [{ kind: "line", x: "month", y: "revenue" }];
}
```

Give any part content of yours (or a `document`, a `model` and a `data` store to the root) to
replace what it draws, one part at a time: `*chartSeriesTemplate="let series"`,
`*chartAxisTicks="let tick"`, `*chartLegendTemplate="let series"`. The root's state is a command
like any other: `[(viewport)]`, `[(hiddenSeries)]`, `[(selection)]`, `[(brush)]` and
`[(focusedPoint)]`, with `(viewportChangeDetails)` and the other outputs beside them.

The root's types come from its document or its model, so with strict templates a typo in a series
or an axis id is a compile error under `ngc`. See
[the Angular page of the reference](https://fragiola.com/charts/docs/api/angular).

Documentation: **<https://fragiola.com/charts>**. ESM only.

MIT licence.
