import {
    Component,
    computed,
    forwardRef,
    inject,
    input,
    type Signal,
} from "@angular/core";
import type { ChartTypes, HoverTarget } from "@fragiola/charts";
import { ChartCrosshairLine } from "../directives/chart-crosshair-line.ts";
import { ChartCrosshairMarker } from "../directives/chart-crosshair-marker.ts";
import {
    CHART_CROSSHAIR,
    type ChartCrosshairState,
} from "../inject/crosshair-token.ts";
import { engineValue, injectChartInternal } from "../inject/internal.ts";
import {
    bindAttributes,
    bindBaseAttributes,
    dataAttributes,
} from "../utils/bind-attributes.ts";
import { bindPresence } from "../utils/bind-presence.ts";
import { injectHost } from "../utils/host.ts";

const NO_POINTS: readonly HoverTarget[] = Object.freeze([]);

/**
 * `[chartCrosshair]`: a `g` (the app's), in the document only while the pointer is over the plot
 * (a comment holds its place meanwhile). With no content of the app's it draws a
 * `[chartCrosshairLine]` and a `[chartCrosshairMarker]` per point of the scope; the app's own
 * content reads its state (`#crosshair="chartCrosshair"`, `crosshair.state()?.points`). The only
 * parts that render again on a pointer move are the crosshair and the tooltip.
 */
@Component({
    selector: "[chartCrosshair]",
    exportAs: "chartCrosshair",
    imports: [ChartCrosshairLine, ChartCrosshairMarker],
    providers: [
        {
            provide: CHART_CROSSHAIR,
            useFactory: () => inject(forwardRef(() => ChartCrosshair)).state,
        },
    ],
    template: `<ng-content>@if (state(); as shown) {<svg:line chartCrosshairLine />@for (point of shown.points; track point.seriesId) {<svg:circle [chartCrosshairMarker]="point" />}}</ng-content>`,
})
export class ChartCrosshair<T extends ChartTypes = ChartTypes> {
    /**
     * which points it shows: `"point"` (default), the one under the pointer; `"axis"`, every
     * series' point at that place
     */
    readonly scope = input<"point" | "axis" | undefined>();
    /** the crosshair's state, null while nothing is hovered */
    readonly state: Signal<ChartCrosshairState<T> | null>;

    constructor() {
        const element = injectHost<SVGGElement>();
        const internal = injectChartInternal();
        const hover = engineValue(internal, ["hover"], (engine) =>
            engine.get("hover"),
        );
        const plot = engineValue(
            internal,
            ["view"],
            (engine) => engine.get("view").plot,
        );
        const points = engineValue(internal, ["hover", "view"], (engine) =>
            this.scope() === "axis"
                ? engine.get("hover-points")
                : (engine.get("hover")?.target ?? null),
        );
        this.state = computed((): ChartCrosshairState | null => {
            const now = hover();
            if (!now) return null;
            const shown = points();
            return {
                hover: now,
                plot: plot(),
                targeted: now.target !== null,
                points: Array.isArray(shown)
                    ? shown
                    : shown
                      ? [shown as HoverTarget]
                      : NO_POINTS,
            };
        }) as unknown as Signal<ChartCrosshairState<T> | null>;
        bindPresence(element, () => this.state() !== null);
        bindAttributes(element, () =>
            dataAttributes({
                "charts-part": "crosshair",
                scope: this.scope() ?? "point",
                targeted: this.state()?.targeted,
            }),
        );
        bindBaseAttributes(element, () => ({ "pointer-events": "none" }));
    }
}
