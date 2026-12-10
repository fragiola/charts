import { Component, input, type Signal } from "@angular/core";
import type { ChartTypes, Tick } from "@fragiola/charts";
import { type ChartAxisState, chartAxis } from "../inject/inject-chart-axis.ts";
import { injectChartInternal } from "../inject/internal.ts";
import { bindAttributes } from "../utils/bind-attributes.ts";
import { injectHost } from "../utils/host.ts";

/** A gridline's state. */
export interface ChartGridlineState<T extends ChartTypes = ChartTypes> {
    readonly tick: Tick;
    readonly axis: ChartAxisState<T>;
}

/**
 * `[chartGridlines]`: a `g` (the app's) with a `line` across the plot at each tick of an axis. The
 * `g` carries `data-axis-id`, `data-dimension` and, while the axis is zoomed, `data-zoomed`.
 */
@Component({
    selector: "[chartGridlines]",
    exportAs: "chartGridlines",
    template: `@let axis = state(); @for (tick of axis.ticks; track tick.value) {@if (axis.dimension === "x") {<svg:line data-charts-part="gridline" data-dimension="x" [attr.class]="lineClass()" [attr.x1]="tick.position" [attr.x2]="tick.position" [attr.y1]="axis.plot.y" [attr.y2]="axis.plot.y + axis.plot.height" />} @else {<svg:line data-charts-part="gridline" data-dimension="y" [attr.class]="lineClass()" [attr.x1]="axis.plot.x" [attr.x2]="axis.plot.x + axis.plot.width" [attr.y1]="tick.position" [attr.y2]="tick.position" />}}`,
})
export class ChartGridlines<T extends ChartTypes = ChartTypes> {
    /** the axis whose ticks it follows (`axisId="y"`) */
    readonly axisId = input.required<T["axisId"]>();
    /** each gridline's class (a gridline's state is on its `data-*`) */
    readonly lineClass = input<string | undefined>();
    /** the axis' state */
    readonly state: Signal<ChartAxisState<T>>;

    constructor() {
        const element = injectHost<SVGGElement>();
        const { state, props } = chartAxis(
            injectChartInternal(),
            () => this.axisId() as string,
            () => undefined,
        );
        this.state = state as unknown as Signal<ChartAxisState<T>>;
        bindAttributes(element, () => {
            // the axis' attributes but its edge: gridlines cross the plot, they are on no edge
            const { "data-edge": _edge, ...own } = props();
            return { ...own, "data-charts-part": "gridlines" };
        });
    }
}
