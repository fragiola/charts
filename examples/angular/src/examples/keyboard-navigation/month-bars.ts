import { Component } from "@angular/core";
import { CHART, injectChartSeries } from "@fragiola/charts-angular";
import { styles } from "./styles";

/**
 * One product line's bars, in the colour of the enclosing series (its state, from
 * `injectChartSeries()`, which also writes the series' `data-*` on this `g`).
 */
@Component({
    selector: "g[appMonthBars]",
    imports: [CHART],
    host: { "[class]": "styles.series(series.state())" },
    template: `<svg:rect *chartBars="let bar" [chartBar]="bar" [class]="styles.bar" />`,
})
export class MonthBars {
    protected readonly styles = styles;
    protected readonly series = injectChartSeries();
}
