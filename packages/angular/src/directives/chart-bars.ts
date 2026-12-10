import { Directive, input } from "@angular/core";
import type { BarRect, ChartTypes, SeriesView } from "@fragiola/charts";
import { seriesView } from "../inject/internal.ts";
import { bindKeyedViews } from "../utils/keyed-views.ts";

/** What the app's element for a bar is given: `let bar`. */
export interface ChartBarsContext {
    readonly $implicit: BarRect;
    readonly bar: BarRect;
}

/**
 * `*chartBars`: a bar series' bars, the app's element once per category that has a value
 * (`<svg:rect *chartBars="let bar" [chartBar]="bar" />`). Grouped, stacked and horizontal bars are
 * the same part: the document decides. It renders no element of its own.
 */
@Directive({ selector: "[chartBars]" })
export class ChartBars<T extends ChartTypes = ChartTypes> {
    /** the series (`*chartBars="let bar; series: series"`; default: the enclosing `[chartSeries]` item's) */
    readonly series = input<SeriesView<T> | undefined>(undefined, {
        alias: "chartBarsSeries",
    });

    constructor() {
        const view = seriesView(
            () => this.series() as SeriesView | undefined,
            "chartBars",
        );
        bindKeyedViews(
            () => view().bars,
            (bar) => bar.index,
            (bar): ChartBarsContext => ({ $implicit: bar, bar }),
        );
    }

    static ngTemplateContextGuard(
        _directive: ChartBars,
        _context: unknown,
    ): _context is ChartBarsContext {
        return true;
    }
}
