import { computed, Directive, input, type Signal } from "@angular/core";
import {
    type ChartPointDatum,
    type ChartTypes,
    type PointShape,
    pointShapePath,
} from "@fragiola/charts";
import {
    engineValue,
    injectChartInternal,
    modelValue,
    samePoint,
    seriesOf,
} from "../inject/internal.ts";
import {
    attributeValues,
    bindAttributes,
    bindBaseAttributes,
    dataAttributes,
} from "../utils/bind-attributes.ts";
import { injectHost, optionalNumber } from "../utils/host.ts";

/** A point's state. */
export interface ChartPointState<T extends ChartTypes = ChartTypes> {
    readonly point: ChartPointDatum<T>;
    /** its series' place among the document's series, from 1 (`data-series-index`) */
    readonly seriesIndex: number;
    readonly selected: boolean;
    readonly hovered: boolean;
}

/**
 * `[chartPoint]="point"`: a point at its pixels, on the app's `circle` (`cx`, `cy`; its radius is
 * the `r` attribute, 3 until the app gives its own, as an attribute or CSS `r`; a bubble's, a
 * sized scatter's point, its own radius `point.r`). With a `shape` that is not a circle, put it on
 * a `path`: its `d` draws that shape, as wide as `2 × r` (`data-shape`).
 */
@Directive({ selector: "[chartPoint]", exportAs: "chartPoint" })
export class ChartPoint<T extends ChartTypes = ChartTypes> {
    /** the point (`[chartPoint]="point"`, from `*chartPoints`) */
    readonly point = input.required<ChartPointDatum<T>>({
        alias: "chartPoint",
    });
    /**
     * the point's shape (default `"circle"`): the cue beside colour that tells one series' points
     * from another's. Another shape is drawn by the `path` it is on
     */
    readonly shape = input<PointShape | undefined>();
    /** the radius (default 3, a bubble's own): a circle's `r`, half a shape's width */
    readonly r = input<number | undefined, unknown>(undefined, {
        transform: optionalNumber,
    });
    /** the point's state */
    readonly state: Signal<ChartPointState<T>>;

    constructor() {
        const element = injectHost<SVGElement>();
        const internal = injectChartInternal();
        const series = seriesOf(internal, () => this.point().seriesId);
        const selected = modelValue(internal, (state) =>
            state.selection.some((entry) => samePoint(entry, this.point())),
        );
        const hovered = engineValue(internal, ["hover"], (engine) =>
            samePoint(engine.get("hover")?.target, this.point()),
        );
        this.state = computed(() => ({
            point: this.point(),
            seriesIndex: series()?.index ?? 0,
            selected: selected(),
            hovered: hovered(),
        }));
        bindAttributes(element, () => {
            const { point, selected, hovered } = this.state();
            const shape = this.shape() ?? "circle";
            return {
                ...dataAttributes({
                    "charts-part": "point",
                    "series-id": point.seriesId,
                    "series-index": series()?.index,
                    index: point.index,
                    shape: shape === "circle" ? undefined : shape,
                    selected,
                    hovered,
                }),
                ...(shape === "circle"
                    ? attributeValues({ cx: point.px, cy: point.py })
                    : {
                          d: pointShapePath(
                              shape,
                              point.px,
                              point.py,
                              (this.r() ?? point.r ?? 3) * 2,
                          ),
                      }),
            };
        });
        bindBaseAttributes(element, () =>
            (this.shape() ?? "circle") === "circle"
                ? { r: String(this.r() ?? this.point().r ?? 3) }
                : {},
        );
    }
}
