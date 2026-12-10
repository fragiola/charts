import { Component, type Signal } from "@angular/core";
import {
    type ChartGesture,
    chartGesture,
} from "../inject/inject-chart-gesture.ts";
import { CHART_PLOT_CLIP, injectChartInternal } from "../inject/internal.ts";
import {
    bindAttributes,
    bindBaseAttributes,
} from "../utils/bind-attributes.ts";
import { bindStructuralStyle } from "../utils/bind-structural-style.ts";
import { clipId } from "../utils/clip-id.ts";
import { injectHost } from "../utils/host.ts";
import { PLOT_CLIP_TEMPLATE, plotClip } from "./plot-clip.ts";

/** A layer's state: the gesture under way. */
export type ChartLayerState = ChartGesture;

/**
 * `[chartLayer]`: an `svg` over the whole root, like `[chartPlot]`, that takes no pointer input
 * (`pointer-events: none`), for the SVG parts that go *under* a canvas. The layers stack in
 * document order: a `[chartLayer]`, then a canvas, then `[chartPlot]` on top.
 */
@Component({
    selector: "[chartLayer]",
    exportAs: "chartLayer",
    providers: [{ provide: CHART_PLOT_CLIP, useFactory: clipId }],
    template: `${PLOT_CLIP_TEMPLATE}<ng-content />`,
})
export class ChartLayer {
    /** the layer's state */
    readonly state: Signal<ChartLayerState>;
    /** @internal */
    protected readonly clip = plotClip();

    constructor() {
        const element = injectHost<SVGSVGElement>();
        this.state = chartGesture(injectChartInternal());
        bindAttributes(element, () => ({ "data-charts-part": "layer" }));
        bindBaseAttributes(element, () => ({ "aria-hidden": "true" }));
        bindStructuralStyle(element, () => ({
            position: "absolute",
            inset: "0",
            width: "100%",
            height: "100%",
            overflow: "hidden",
            pointerEvents: "none",
        }));
    }
}
