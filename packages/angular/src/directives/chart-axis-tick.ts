import {
    computed,
    Directive,
    forwardRef,
    inject,
    input,
    type Signal,
} from "@angular/core";
import type { ChartTypes, Tick } from "@fragiola/charts";
import {
    CHART_AXIS_TICK,
    type ChartAxisTickState,
    injectAxis,
} from "../inject/axis-tokens.ts";
import { bindAttributes, dataAttributes } from "../utils/bind-attributes.ts";
import { injectHost } from "../utils/host.ts";

/**
 * `[chartAxisTick]="tick"`: a `g` (the app's) moved to the tick, on the axis' edge (`data-edge` on
 * the axis says which). Draw its mark and text from `0, 0`, or use `[chartAxisTickMark]` and
 * `[chartAxisTickLabel]`, which point away from the plot by themselves.
 */
@Directive({
    selector: "[chartAxisTick]",
    exportAs: "chartAxisTick",
    providers: [
        {
            provide: CHART_AXIS_TICK,
            useFactory: () => inject(forwardRef(() => ChartAxisTick)).state,
        },
    ],
})
export class ChartAxisTick<T extends ChartTypes = ChartTypes> {
    /** the tick (`[chartAxisTick]="tick"`, from `*chartAxisTicks`) */
    readonly tick = input.required<Tick>({ alias: "chartAxisTick" });
    /** the tick's state */
    readonly state: Signal<ChartAxisTickState<T>>;

    constructor() {
        const element = injectHost<SVGGElement>();
        const axis = injectAxis("chartAxisTick");
        this.state = computed(() => ({
            tick: this.tick(),
            axis: axis(),
        })) as unknown as Signal<ChartAxisTickState<T>>;
        bindAttributes(element, () => {
            const { tick, axis } = this.state();
            return {
                ...dataAttributes({
                    "charts-part": "axis-tick",
                    "axis-id": axis.axisId,
                    dimension: axis.dimension,
                    value: tick.value,
                }),
                transform:
                    axis.dimension === "x"
                        ? `translate(${tick.position} ${axis.edgePosition})`
                        : `translate(${axis.edgePosition} ${tick.position})`,
            };
        });
    }
}
