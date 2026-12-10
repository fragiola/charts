import { Component } from "@angular/core";
import { CHART, injectChartSeries } from "@fragiola/charts-angular";
import { styles } from "./styles";

// A series' bars, coloured from the series' state (the enclosing `[chartSeries]` item's); hover
// and selection reach each bar as its `data-*` state. Its `g` carries the series' `data-*`.

@Component({
    selector: "svg:g[appSeriesBars]",
    imports: [CHART],
    template: `
        <svg:rect
            *chartBars="let bar"
            [chartBar]="bar"
            [class]="barClass()"
        />
    `,
})
export class SeriesBars {
    protected readonly styles = styles;
    protected readonly series = injectChartSeries();
    /** A bar's classes: its series' colour, read from the series' state, and its shape. */
    protected barClass(): string {
        return `${styles.series(this.series.state())} ${styles.bar}`;
    }
}
