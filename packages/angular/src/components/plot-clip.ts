// The clip path of a `[chartPlot]` or a `[chartLayer]`: the plot area's rectangle, which renders
// again when the plot moves only (packages/react's `PlotClip`).
import { inject, type Signal } from "@angular/core";
import type { PlotRect } from "@fragiola/charts";
import {
    CHART_PLOT_CLIP,
    engineValue,
    injectChartInternal,
} from "../inject/internal.ts";

/** @internal The clip's id and rectangle, for the template of a plot or a layer. */
export interface PlotClip {
    readonly id: string;
    readonly plot: Signal<PlotRect>;
}

/** @internal The clip of the plot or layer being created. */
export function plotClip(): PlotClip {
    return {
        id: inject(CHART_PLOT_CLIP),
        plot: engineValue(
            injectChartInternal(),
            ["view"],
            (engine) => engine.get("view").plot,
        ),
    };
}

/** @internal The clip's elements, first in the plot's or the layer's template. */
export const PLOT_CLIP_TEMPLATE = `<svg:defs data-charts-part="defs"><svg:clipPath data-charts-part="plot-clip" [attr.id]="clip.id"><svg:rect data-charts-part="plot-clip-rect" [attr.x]="clip.plot().x" [attr.y]="clip.plot().y" [attr.width]="clip.plot().width > 0 ? clip.plot().width : 0" [attr.height]="clip.plot().height > 0 ? clip.plot().height : 0" /></svg:clipPath></svg:defs>`;
