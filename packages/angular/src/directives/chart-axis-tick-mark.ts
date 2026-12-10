import { Directive, input, type Signal } from "@angular/core";
import { axisOutward } from "@fragiola/charts";
import {
    type ChartAxisTickState,
    injectAxisTick,
} from "../inject/axis-tokens.ts";
import {
    attributeValues,
    bindAttributes,
    dataAttributes,
} from "../utils/bind-attributes.ts";
import { injectHost, optionalNumber } from "../utils/host.ts";

/**
 * `[chartAxisTickMark]`: a tick's `line` (the app's), from the axis' edge away from the plot (down
 * on a bottom axis, towards the inline start on a start axis, mirrored in rtl). Inside
 * `[chartAxisTick]`. Unstyled: it has no stroke until the app gives one.
 */
@Directive({ selector: "[chartAxisTickMark]", exportAs: "chartAxisTickMark" })
export class ChartAxisTickMark {
    /** how far it reaches away from the plot, in pixels (default 6); negative: into the plot */
    readonly length = input<number | undefined, unknown>(undefined, {
        transform: optionalNumber,
    });
    /** the tick's state */
    readonly state: Signal<ChartAxisTickState>;

    constructor() {
        const element = injectHost<SVGLineElement>();
        this.state = injectAxisTick("chartAxisTickMark");
        bindAttributes(element, () => {
            const { axis } = this.state();
            const length = this.length() ?? 6;
            const [x, y] = axisOutward(axis.edge, axis.direction);
            return {
                ...dataAttributes({
                    "charts-part": "axis-tick-mark",
                    "axis-id": axis.axisId,
                    dimension: axis.dimension,
                }),
                ...attributeValues({
                    x1: 0,
                    y1: 0,
                    x2: x * length,
                    y2: y * length,
                }),
            };
        });
    }
}
