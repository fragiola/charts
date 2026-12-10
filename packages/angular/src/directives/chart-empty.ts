import { computed, Directive, type Signal } from "@angular/core";
import type { PlotRect } from "@fragiola/charts";
import { chartEmpty } from "../inject/inject-chart-empty.ts";
import { engineValue, injectChartInternal } from "../inject/internal.ts";
import { bindAttributes } from "../utils/bind-attributes.ts";
import { bindPresence } from "../utils/bind-presence.ts";
import { bindStructuralStyle, px } from "../utils/bind-structural-style.ts";
import { injectHost } from "../utils/host.ts";

/** The empty state's state: the plot it covers. */
export interface ChartEmptyState {
    readonly plot: PlotRect;
}

/**
 * `[chartEmpty]`: the app's `div` with its message and actions, in the document while the chart
 * has no data (no series of the document has a point in the data store), over the plot area. It
 * has no text, no role and no name of its own. A sibling of `[chartPlot]`, inside `[chartRoot]`.
 */
@Directive({ selector: "[chartEmpty]", exportAs: "chartEmpty" })
export class ChartEmpty {
    /** the empty state's state, null while the chart has data */
    readonly state: Signal<ChartEmptyState | null>;

    constructor() {
        const element = injectHost<HTMLElement>();
        const internal = injectChartInternal();
        const empty = chartEmpty(internal);
        const plot = engineValue(
            internal,
            ["view"],
            (engine) => engine.get("view").plot,
        );
        this.state = computed(() => (empty() ? { plot: plot() } : null));
        bindPresence(element, empty);
        bindAttributes(element, () => ({ "data-charts-part": "empty" }));
        bindStructuralStyle(element, () => {
            const { x, y, width, height } = plot();
            return {
                position: "absolute",
                left: px(x),
                top: px(y),
                width: px(Math.max(0, width)),
                height: px(Math.max(0, height)),
            };
        });
    }
}
