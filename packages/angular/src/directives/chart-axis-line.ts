import { Directive, type Signal } from "@angular/core";
import { injectAxis } from "../inject/axis-tokens.ts";
import type { ChartAxisState } from "../inject/inject-chart-axis.ts";
import {
    attributeValues,
    bindAttributes,
    dataAttributes,
} from "../utils/bind-attributes.ts";
import { injectHost } from "../utils/host.ts";

/** `[chartAxisLine]`: the axis' `line` (the app's) along the plot's edge, inside `[chartAxis]`. */
@Directive({ selector: "[chartAxisLine]", exportAs: "chartAxisLine" })
export class ChartAxisLine {
    /** the axis' state */
    readonly state: Signal<ChartAxisState>;

    constructor() {
        const element = injectHost<SVGLineElement>();
        this.state = injectAxis("chartAxisLine");
        bindAttributes(element, () => {
            const axis = this.state();
            const { plot, edgePosition: at } = axis;
            return {
                ...dataAttributes({
                    "charts-part": "axis-line",
                    "axis-id": axis.axisId,
                    dimension: axis.dimension,
                }),
                ...attributeValues(
                    axis.dimension === "x"
                        ? {
                              x1: plot.x,
                              x2: plot.x + plot.width,
                              y1: at,
                              y2: at,
                          }
                        : {
                              x1: at,
                              x2: at,
                              y1: plot.y,
                              y2: plot.y + plot.height,
                          },
                ),
            };
        });
    }
}
