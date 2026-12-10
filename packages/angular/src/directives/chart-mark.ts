import { computed, Directive, input, type Signal } from "@angular/core";
import { type Mark, markPath } from "@fragiola/charts";
import {
    engineValue,
    injectChartInternal,
    modelValue,
    samePoint,
} from "../inject/internal.ts";
import { bindAttributes, dataAttributes } from "../utils/bind-attributes.ts";
import { injectHost } from "../utils/host.ts";

/** A mark's state. */
export interface ChartMarkState {
    readonly mark: Mark;
    readonly selected: boolean;
    /** the pointer is over it */
    readonly hovered: boolean;
    /** it is the keyboard's focused point */
    readonly focused: boolean;
}

/**
 * `[chartMark]="mark"`: one mark of the chart's layout on the app's `path` (a slice, a bar, a
 * cell, a node, a link, a region), placed by the core. Its look is the app's, from its state
 * (`data-selected`, `data-hovered`, `data-depth`, `data-part`, ...).
 */
@Directive({ selector: "[chartMark]", exportAs: "chartMark" })
export class ChartMark {
    /** the mark (`[chartMark]="mark"`) */
    readonly mark = input.required<Mark>({ alias: "chartMark" });
    /** the mark's state */
    readonly state: Signal<ChartMarkState>;

    constructor() {
        const element = injectHost<SVGPathElement>();
        const internal = injectChartInternal();
        const selected = modelValue(internal, (state) =>
            state.selection.some((point) => samePoint(point, this.mark())),
        );
        const focused = modelValue(internal, (state) =>
            samePoint(state.focusedPoint, this.mark()),
        );
        const hovered = engineValue(internal, ["hover"], (engine) =>
            samePoint(engine.get("hover")?.target, this.mark()),
        );
        this.state = computed(() => ({
            mark: this.mark(),
            selected: selected(),
            hovered: hovered(),
            focused: focused(),
        }));
        bindAttributes(element, () => {
            const { mark, selected, hovered, focused } = this.state();
            return {
                ...dataAttributes({
                    "charts-part": "mark",
                    "series-id": mark.seriesId,
                    index: mark.index,
                    shape: mark.shape.type,
                    part: mark.part,
                    depth: mark.depth,
                    selected,
                    hovered,
                    focused,
                }),
                d: markPath(mark.shape),
                // a polygon's holes, as the canvas and WebGL fill them
                "fill-rule":
                    mark.shape.type === "polygon" ? "evenodd" : undefined,
            };
        });
    }
}
