import { computed, Directive, input, type Signal } from "@angular/core";
import {
    type BarOrientation,
    type BarRect,
    type ChartTypes,
    type PointFields,
    pointFields,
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
    dataAttributes,
} from "../utils/bind-attributes.ts";
import { injectHost } from "../utils/host.ts";

/** A bar's state. */
export interface ChartBarState<T extends ChartTypes = ChartTypes> {
    readonly bar: BarRect;
    readonly seriesId: T["seriesId"];
    /** its series' place among the document's series, from 1 (`data-series-index`) */
    readonly seriesIndex: number;
    /** which way it grows (`data-orientation`) */
    readonly orientation: BarOrientation;
    /** it is a layer of a stack (`data-stacked`) */
    readonly stacked: boolean;
    /**
     * where a floating bar starts on its value axis (its series' `fields.base`); undefined: it
     * starts at zero, or at its layer below in a stack
     */
    readonly base: number | undefined;
    /** a floating bar ends below its base (`data-decreasing`: a waterfall's negative step) */
    readonly decreasing: boolean;
    /** its point's other values, when its series has fields (`{ base, delta, total }`) */
    readonly fields: PointFields | undefined;
    readonly selected: boolean;
    /** the pointer is over this bar's point */
    readonly hovered: boolean;
}

/**
 * `[chartBar]="bar"`: one bar's `rect` (the app's), placed by the engine: grouped or stacked,
 * vertical or horizontal, as the document says; a floating bar from its series' `fields.base`.
 * `data-negative` marks a value under zero, `data-decreasing` a floating bar that ends below its
 * base.
 */
@Directive({ selector: "[chartBar]", exportAs: "chartBar" })
export class ChartBar<T extends ChartTypes = ChartTypes> {
    /** the bar (`[chartBar]="bar"`, from `*chartBars`) */
    readonly bar = input.required<BarRect>({ alias: "chartBar" });
    /** the bar's state */
    readonly state: Signal<ChartBarState<T>>;

    constructor() {
        const element = injectHost<SVGRectElement>();
        const internal = injectChartInternal();
        const series = seriesOf(internal, () => this.bar().seriesId);
        const selected = modelValue(internal, (state) =>
            state.selection.some((point) => samePoint(point, this.bar())),
        );
        const hovered = engineValue(internal, ["hover"], (engine) =>
            samePoint(engine.get("hover")?.target, this.bar()),
        );
        this.state = computed(() => {
            const bar = this.bar();
            return {
                bar,
                seriesId: bar.seriesId,
                seriesIndex: series()?.index ?? 0,
                orientation: series()?.orientation ?? "vertical",
                stacked: series()?.stack !== undefined,
                base: bar.base,
                decreasing: bar.base !== undefined && bar.value < bar.base,
                fields: pointFields(
                    internal.current().data.get(bar.seriesId),
                    bar.index,
                ),
                selected: selected(),
                hovered: hovered(),
            };
        }) as unknown as Signal<ChartBarState<T>>;
        bindAttributes(element, () => {
            const state = this.state();
            const { bar } = state;
            return {
                ...dataAttributes({
                    "charts-part": "bar",
                    "series-id": bar.seriesId,
                    "series-index": series()?.index,
                    index: bar.index,
                    orientation: state.orientation,
                    stacked: state.stacked,
                    selected: state.selected,
                    hovered: state.hovered,
                    negative: bar.value < 0,
                    decreasing: state.decreasing,
                }),
                ...attributeValues({
                    x: bar.x,
                    y: bar.y,
                    width: bar.width,
                    height: bar.height,
                }),
            };
        });
    }
}
