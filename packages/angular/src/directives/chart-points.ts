import { computed, Directive, input } from "@angular/core";
import {
    type ChartPointDatum,
    type ChartTypes,
    drawnPoints,
    type SeriesView,
} from "@fragiola/charts";
import { injectChartInternal, seriesView } from "../inject/internal.ts";
import { optionalNumber } from "../utils/host.ts";
import { bindKeyedViews } from "../utils/keyed-views.ts";

/** What the app's element for a point is given: `let point`. */
export interface ChartPointsContext<T extends ChartTypes = ChartTypes> {
    readonly $implicit: ChartPointDatum<T>;
    readonly point: ChartPointDatum<T>;
}

/**
 * `*chartPoints`: a series' points, the app's element once per point
 * (`<svg:circle *chartPoints="let point" [chartPoint]="point" />`). For small sets: while the
 * series is downsampled, or draws more than `max` points, it renders none. A missing value draws
 * no point. With `end: 'base'` the points are where each mark starts. It renders no element of
 * its own.
 */
@Directive({ selector: "[chartPoints]" })
export class ChartPoints<T extends ChartTypes = ChartTypes> {
    /** the series (`*chartPoints="let point; series: series"`; default: the enclosing `[chartSeries]` item's) */
    readonly series = input<SeriesView<T> | undefined>(undefined, {
        alias: "chartPointsSeries",
    });
    /** the most points drawn as elements (`*chartPoints="let point; max: 100"`): a series drawing more renders none. Default 5000 */
    readonly max = input<number | undefined, unknown>(undefined, {
        alias: "chartPointsMax",
        transform: optionalNumber,
    });
    /**
     * which end of each mark (`*chartPoints="let point; end: 'base'"`): `"value"` (default), or
     * `"base"`, where it starts (a rule's base end: a dumbbell's other head; a ranged area's
     * lower edge)
     */
    readonly end = input<"value" | "base" | undefined>(undefined, {
        alias: "chartPointsEnd",
    });

    constructor() {
        const internal = injectChartInternal();
        const view = seriesView(
            () => this.series() as SeriesView | undefined,
            "chartPoints",
        );
        const points = computed(() =>
            drawnPoints(
                view(),
                internal.current().data,
                this.max() ?? 5000,
                this.end() ?? "value",
            ),
        );
        bindKeyedViews(
            points,
            (point) => point.index,
            (point): ChartPointsContext => ({ $implicit: point, point }),
        );
    }

    static ngTemplateContextGuard<T extends ChartTypes>(
        _directive: ChartPoints<T>,
        _context: unknown,
    ): _context is ChartPointsContext<T> {
        return true;
    }
}
