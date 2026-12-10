import {
    afterRenderEffect,
    computed,
    Directive,
    input,
    type Signal,
    untracked,
} from "@angular/core";
import {
    type Brush,
    brushSlider,
    type ChartBrushView,
    type ChartTypes,
    type PlotRect,
} from "@fragiola/charts";
import { chartBrush } from "../inject/inject-chart-brush.ts";
import {
    chartValue,
    engineValue,
    injectChartInternal,
} from "../inject/internal.ts";
import {
    attributeValues,
    bindAttributes,
    bindBaseAttributes,
    dataAttributes,
} from "../utils/bind-attributes.ts";
import { bindPresence } from "../utils/bind-presence.ts";
import { injectHost, optionalBoolean } from "../utils/host.ts";

/** @internal two axis ranges are the same pair of numbers */
export const sameRange = (
    a: readonly [number, number] | undefined,
    b: readonly [number, number] | undefined,
): boolean =>
    a === b || (a !== undefined && a[0] === b?.[0] && a[1] === b?.[1]);

/** The brush's state. */
export interface ChartBrushState<T extends ChartTypes = ChartTypes> {
    readonly brush: Brush<T>;
    /** the region as drawn: its rectangle and its ranges in pixels */
    readonly view: ChartBrushView<T>;
    readonly plot: PlotRect;
    /** a brush gesture is under way (a drag of the body or of a handle, or a brush drag) */
    readonly brushing: boolean;
}

/**
 * `[chartBrush]`: the brushed region's `rect` (the app's; a brush drag draws it, `brush.set` sets
 * it), in the document while there is a brush. A range on an x axis alone is a band across the
 * plot's height, one on a y axis alone a band across its width, both a rectangle; of several
 * ranges on one dimension the first is drawn. The rectangle stays inside the plot. `data-axis-id`
 * is the first drawn range's axis.
 *
 * Its body moves the region: a drag on it moves the drawn ranges as they are, kept inside their
 * axes' whole extent, and a press on it is not the plot's. With `focusable` it is a slider tab
 * stop as well. `[chartBrushHandle]` moves one end.
 */
@Directive({ selector: "[chartBrush]", exportAs: "chartBrush" })
export class ChartBrush<T extends ChartTypes = ChartTypes> {
    /**
     * the body is a tab stop too: a `role="slider"` whose value is the first drawn range's lower
     * end, moved by the arrow keys (a tenth of the plot with Shift), Home and End. Its name
     * (`aria-label`) is the app's. Default false: the body moves by the pointer only
     */
    readonly focusable = input<boolean | undefined, unknown>(undefined, {
        transform: optionalBoolean,
    });
    /**
     * the app's words for the body's value (`aria-valuetext`, with `focusable`: the range as a
     * sentence), from its state
     */
    readonly valueText = input<
        ((state: ChartBrushState<T>) => string) | undefined
    >();
    /** the brush's state, null while there is none */
    readonly state: Signal<ChartBrushState<T> | null>;

    constructor() {
        const element = injectHost<SVGRectElement>();
        const internal = injectChartInternal();
        const view = chartBrush(internal);
        const plot = engineValue(
            internal,
            ["view"],
            (engine) => engine.get("view").plot,
        );
        const brushing = engineValue(internal, ["gesture", "view"], (engine) =>
            engine.is("brushing"),
        );
        const axisId = () => view()?.ranges[0]?.axisId;
        const extent = chartValue(
            internal,
            ["view"],
            ({ engine, model }) => {
                const id = axisId();
                return id === undefined
                    ? undefined
                    : (model.get("axis-extent-by", { axisId: id }) ??
                          engine.get("view").axisBy[id]?.domain);
            },
            sameRange,
        );
        const log = engineValue(internal, ["view"], (engine) => {
            const id = axisId();
            return (
                id !== undefined &&
                engine.get("view").axisBy[id]?.scale.kind === "log"
            );
        });
        // the element is the engine's brush body while it is there
        afterRenderEffect((onCleanup) => {
            const { engine } = internal.current();
            untracked(() => onCleanup(engine.adapter.attachBrushBody(element)));
        });
        this.state = computed((): ChartBrushState | null => {
            const drawn = view();
            if (!drawn) return null;
            return {
                brush: drawn.brush,
                view: drawn,
                plot: plot(),
                brushing: brushing(),
            };
        }) as unknown as Signal<ChartBrushState<T> | null>;
        const slider = computed(() => {
            const first = view()?.ranges[0];
            return this.focusable() && first
                ? brushSlider(first, extent(), log())
                : null;
        });
        bindPresence(element, () => this.state() !== null);
        bindAttributes(element, () => {
            const state = this.state() as ChartBrushState | null;
            if (!state) return {};
            const drawn = state.view;
            const shown = slider();
            const valueText = this.valueText() as
                | ((state: ChartBrushState) => string)
                | undefined;
            return {
                ...dataAttributes({
                    "charts-part": "brush",
                    "axis-id": drawn.ranges[0]?.axisId,
                    brushing: state.brushing,
                }),
                ...(shown
                    ? attributeValues({
                          "aria-orientation": shown.orientation,
                          "aria-valuenow": shown.now,
                          "aria-valuemin": shown.min,
                          "aria-valuemax": shown.max,
                          "aria-valuetext": valueText?.(state),
                      })
                    : {}),
                ...attributeValues({
                    x: drawn.x,
                    y: drawn.y,
                    width: drawn.width,
                    height: drawn.height,
                }),
            };
        });
        bindBaseAttributes(element, () => {
            const shown = slider() !== null;
            return {
                role: shown ? "slider" : undefined,
                tabindex: shown ? "0" : undefined,
                "pointer-events": "all",
            };
        });
    }
}
