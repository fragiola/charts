import { computed, Directive, input, type Signal } from "@angular/core";
import type {
    ChartTypes,
    FocusTarget,
    PlotRect,
    SeriesFocusTarget,
} from "@fragiola/charts";
import {
    engineValue,
    injectChartInternal,
    seriesOf,
} from "../inject/internal.ts";
import {
    attributeValues,
    bindAttributes,
    bindBaseAttributes,
    dataAttributes,
} from "../utils/bind-attributes.ts";
import { bindPresence } from "../utils/bind-presence.ts";
import { injectHost } from "../utils/host.ts";

/**
 * The focus indicator's state: what is focused (a point, or a series: `level`) and the plot. On a
 * point `target` is the point and its pixels; on a series it is the series and the box its data
 * takes in the plot.
 */
export type ChartFocusIndicatorState<T extends ChartTypes = ChartTypes> = {
    /** the focused series' place among the document's series, from 1 (`data-series-index`) */
    readonly seriesIndex: number;
    readonly plot: PlotRect;
} & (
    | { readonly level: "point"; readonly target: FocusTarget<T> }
    | { readonly level: "series"; readonly target: SeriesFocusTarget<T> }
);

/**
 * `[chartFocusIndicator]`: the keyboard's focus inside the plot, in the document while the plot
 * has the keyboard focus (`:focus-visible`) and the focus is at its level. On a `circle` it shows
 * the point level: on the point (`cx`, `cy`), while the point is in view; on any other element (a
 * `rect`) the series level: around the box the series' data takes in the plot (`x`, `y`, `width`,
 * `height`). Write both to show either, as React's one part does; `level` says which one an
 * element is when its tag does not. `data-level`, `data-series-id`, `data-series-index` and, for
 * a point, `data-index`. Inside `[chartPlot]`, over the marks; its look is the app's (a circle's
 * radius is the `r` attribute, 5, or a focused bubble's own radius, until the app's own).
 */
@Directive({
    selector: "[chartFocusIndicator]",
    exportAs: "chartFocusIndicator",
})
export class ChartFocusIndicator<T extends ChartTypes = ChartTypes> {
    /** the level it shows (default: `"point"` on a `circle`, `"series"` on any other element) */
    readonly level = input<"point" | "series" | undefined>();
    /** the indicator's state, null while it is not shown */
    readonly state: Signal<ChartFocusIndicatorState<T> | null>;

    constructor() {
        const element = injectHost<SVGElement>();
        const internal = injectChartInternal();
        const visible = engineValue(internal, ["focus"], (engine) =>
            engine.is("focus-visible"),
        );
        const point = engineValue(internal, ["view", "focus"], (engine) =>
            engine.get("focused-point"),
        );
        const series = engineValue(internal, ["view", "focus"], (engine) =>
            engine.get("focused-series"),
        );
        const plot = engineValue(
            internal,
            ["view"],
            (engine) => engine.get("view").plot,
        );
        const own = computed(
            () =>
                this.level() ??
                (element.localName === "circle" ? "point" : "series"),
        );
        const target = computed(
            (): FocusTarget | SeriesFocusTarget | undefined => {
                if (!visible()) return undefined;
                if (point()?.inPlot) return point() ?? undefined;
                return series() ?? undefined;
            },
        );
        const seriesOfTarget = seriesOf(internal, () => target()?.seriesId);
        this.state = computed((): ChartFocusIndicatorState | null => {
            const shown = target();
            if (!shown) return null;
            const onPoint = shown === point();
            if ((onPoint ? "point" : "series") !== own()) return null;
            const seriesIndex = seriesOfTarget()?.index ?? 0;
            return onPoint
                ? {
                      level: "point",
                      target: shown as FocusTarget,
                      seriesIndex,
                      plot: plot(),
                  }
                : {
                      level: "series",
                      target: shown as SeriesFocusTarget,
                      seriesIndex,
                      plot: plot(),
                  };
        }) as unknown as Signal<ChartFocusIndicatorState<T> | null>;
        bindPresence(element, () => this.state() !== null);
        bindAttributes(element, () => {
            const state = this.state() as ChartFocusIndicatorState | null;
            if (!state) return {};
            const shared = {
                "charts-part": "focus-indicator",
                level: state.level,
                "series-id": state.target.seriesId,
                "series-index": state.seriesIndex || undefined,
            };
            if (state.level === "point") {
                return {
                    ...dataAttributes({ ...shared, index: state.target.index }),
                    ...attributeValues({
                        cx: state.target.px,
                        cy: state.target.py,
                    }),
                };
            }
            const box = state.target;
            return {
                ...dataAttributes(shared),
                ...attributeValues({
                    x: box.x,
                    y: box.y,
                    width: box.width,
                    height: box.height,
                }),
            };
        });
        bindBaseAttributes(element, () => ({
            "pointer-events": "none",
            r:
                own() === "point"
                    ? String(
                          (this.state()?.target as FocusTarget | undefined)
                              ?.r ?? 5,
                      )
                    : undefined,
        }));
    }
}
