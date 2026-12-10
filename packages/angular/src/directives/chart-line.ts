import { Directive, input, type Signal } from "@angular/core";
import type { ChartTypes, SeriesView } from "@fragiola/charts";
import {
    type ChartSeriesState,
    chartSeries,
} from "../inject/inject-chart-series.ts";
import { injectChartInternal } from "../inject/internal.ts";
import {
    bindAttributes,
    bindBaseAttributes,
} from "../utils/bind-attributes.ts";
import { injectHost } from "../utils/host.ts";

/**
 * `[chartLine]`: the app's `path` of a series' line (an area's top edge), downsampled, along the
 * series' curve (`data-curve`); with `edge="base"`, an area's lower edge. It has no stroke until the app gives one, and it is never filled:
 * `fill="none"` is a presentation attribute, which any CSS rule overrides.
 */
@Directive({ selector: "[chartLine]", exportAs: "chartLine" })
export class ChartLine<T extends ChartTypes = ChartTypes> {
    /** the series (default: the enclosing `[chartSeries]` item's) */
    readonly series = input<SeriesView<T> | undefined>();
    /**
     * which edge it draws: `"value"` (default), the line through the values; `"base"`, an
     * area's lower edge (a range's base, a stacked area's layer below: `data-edge="base"`),
     * empty when the area's base is flat
     */
    readonly edge = input<"value" | "base">("value");
    /** the line's state */
    readonly state: Signal<ChartSeriesState<T>>;

    constructor() {
        const element = injectHost<SVGPathElement>();
        const { state, props } = chartSeries(
            injectChartInternal(),
            () => this.series() as SeriesView | undefined,
            "chartLine",
        );
        this.state = state as unknown as Signal<ChartSeriesState<T>>;
        bindAttributes(element, () => {
            const base = this.edge() === "base";
            return {
                ...props(),
                "data-charts-part": "line",
                "data-edge": base ? "base" : undefined,
                d: base ? state().series.baseLine : state().series.line,
            };
        });
        bindBaseAttributes(element, () => ({ fill: "none" }));
    }
}
