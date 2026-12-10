import {
    Component,
    forwardRef,
    inject,
    input,
    type Signal,
} from "@angular/core";
import type { AxisEdge, ChartTypes } from "@fragiola/charts";
import { ChartAxisLine } from "../directives/chart-axis-line.ts";
import { ChartAxisTick } from "../directives/chart-axis-tick.ts";
import { ChartAxisTickMark } from "../directives/chart-axis-tick-mark.ts";
import { ChartAxisTicks } from "../directives/chart-axis-ticks.ts";
import { CHART_AXIS } from "../inject/axis-tokens.ts";
import { type ChartAxisState, chartAxis } from "../inject/inject-chart-axis.ts";
import { injectChartFormat } from "../inject/inject-chart-format.ts";
import { injectChartInternal } from "../inject/internal.ts";
import { bindAttributes } from "../utils/bind-attributes.ts";
import { injectHost } from "../utils/host.ts";
import { ChartAxisTickLabel } from "./chart-axis-tick-label.ts";

/**
 * `[chartAxis]`: an axis' `g` (the app's) on a plot edge (`data-axis-id`, `data-dimension`,
 * `data-edge`, `data-zoomed`), around its line and its ticks:
 *
 * ```html
 * <svg:g chartAxis axisId="time">
 *     <svg:line chartAxisLine />
 *     <svg:g *chartAxisTicks="let tick" [chartAxisTick]="tick">...</svg:g>
 * </svg:g>
 * ```
 *
 * With no content it draws both itself: a line, and the ticks, labelled when `[chartRoot]` has a
 * `format`.
 */
@Component({
    selector: "[chartAxis]",
    exportAs: "chartAxis",
    imports: [
        ChartAxisLine,
        ChartAxisTicks,
        ChartAxisTick,
        ChartAxisTickMark,
        ChartAxisTickLabel,
    ],
    providers: [
        {
            provide: CHART_AXIS,
            useFactory: () => inject(forwardRef(() => ChartAxis)).state,
        },
    ],
    template: `<ng-content><svg:line chartAxisLine /><svg:g *chartAxisTicks="let tick; let lines = lines; format: format()?.ticks" [chartAxisTick]="tick"><svg:line chartAxisTickMark />@if (lines) {<svg:text chartAxisTickLabel [lines]="lines" />}</svg:g></ng-content>`,
})
export class ChartAxis<T extends ChartTypes = ChartTypes> {
    /** the axis (`axisId="x"`) */
    readonly axisId = input.required<T["axisId"]>();
    /** the plot edge it is drawn on (default: `bottom` for x, `start` for y) */
    readonly edge = input<AxisEdge | undefined>();
    /** the axis' state */
    readonly state: Signal<ChartAxisState<T>>;
    /** @internal */
    protected readonly format = injectChartFormat();

    constructor() {
        const element = injectHost<SVGGElement>();
        const { state, props } = chartAxis(
            injectChartInternal(),
            () => this.axisId() as string,
            () => this.edge(),
        );
        this.state = state as unknown as Signal<ChartAxisState<T>>;
        bindAttributes(element, () => ({
            ...props(),
            "data-charts-part": "axis",
        }));
    }
}
