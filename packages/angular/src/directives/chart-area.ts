import { Directive, input, type Signal } from "@angular/core";
import type { ChartTypes, SeriesView } from "@fragiola/charts";
import {
    type ChartSeriesState,
    chartSeries,
} from "../inject/inject-chart-series.ts";
import { injectChartInternal } from "../inject/internal.ts";
import { bindAttributes } from "../utils/bind-attributes.ts";
import { injectHost } from "../utils/host.ts";

/**
 * `[chartArea]`: an area series' filled `path`, the downsampled line closed down to zero (a
 * stacked area: down to the layer below, `data-stacked`). Its outline is a `[chartLine]` beside it
 * in the same series. Unstyled.
 */
@Directive({ selector: "[chartArea]", exportAs: "chartArea" })
export class ChartArea<T extends ChartTypes = ChartTypes> {
    /** the series (default: the enclosing `[chartSeries]` item's) */
    readonly series = input<SeriesView<T> | undefined>();
    /** the area's state */
    readonly state: Signal<ChartSeriesState<T>>;

    constructor() {
        const element = injectHost<SVGPathElement>();
        const { state, props } = chartSeries(
            injectChartInternal(),
            () => this.series() as SeriesView | undefined,
            "chartArea",
        );
        this.state = state as unknown as Signal<ChartSeriesState<T>>;
        bindAttributes(element, () => ({
            ...props(),
            "data-charts-part": "area",
            d: state().series.path,
        }));
    }
}
