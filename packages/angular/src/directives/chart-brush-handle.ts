import {
    afterRenderEffect,
    computed,
    Directive,
    input,
    type Signal,
    untracked,
} from "@angular/core";
import {
    brushHandlePlace,
    type ChartBrushRange,
    type ChartTypes,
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
import { injectHost, optionalNumber } from "../utils/host.ts";
import { sameRange } from "./chart-brush.ts";

/** A brush handle's state. */
export interface ChartBrushHandleState<T extends ChartTypes = ChartTypes> {
    readonly axisId: T["axisId"];
    readonly dimension: "x" | "y";
    /** the end of the range it moves: `start` is the lower value */
    readonly edge: "start" | "end";
    /** that end's value, in the axis' units (a band axis: a band place) */
    readonly value: number;
    /**
     * its pixel along the axis' dimension, where it is drawn: an end outside a zoomed view is
     * drawn at the plot's edge on its side
     */
    readonly position: number;
    /** its end is outside the zoomed view: drawn at the plot's edge (`data-outside`) */
    readonly outside: boolean;
    /** the range it belongs to */
    readonly range: ChartBrushRange<T>;
    /** a brush gesture is under way (this handle's drag, or a brush drag on the plot) */
    readonly brushing: boolean;
}

/**
 * `[chartBrushHandle]`: a `rect` (the app's) on one end of the brushed region that drags that end
 * (and, focused, moves it by the arrow keys, a tenth of the plot with Shift, Home and End),
 * through `brush.set`. In the document while the brush has a range on its axis, after
 * `[chartBrush]`. The two handles are a multi-thumb slider as the APG describes it: each a
 * `role="slider"` tab stop with `aria-orientation`, `aria-valuenow` in the axis' units and
 * `aria-valuemin` / `aria-valuemax` from the axis' whole extent. An end outside a zoomed view is
 * drawn at the plot's edge, with `data-outside`. Its name (`aria-label`) and its
 * `aria-valuetext` (`valueText`) are the app's.
 */
@Directive({ selector: "[chartBrushHandle]", exportAs: "chartBrushHandle" })
export class ChartBrushHandle<T extends ChartTypes = ChartTypes> {
    /** the end of the range it moves: `start` is the range's lower value */
    readonly edge = input.required<"start" | "end">();
    /** the axis whose range it moves (default: the first drawn range's) */
    readonly axisId = input<T["axisId"] | undefined>();
    /** its thickness along the axis, in pixels, centred on the range's end (default 8) */
    readonly size = input<number | undefined, unknown>(undefined, {
        transform: optionalNumber,
    });
    /**
     * the app's words for the handle's value (`aria-valuetext`: a formatted date, a category's
     * name), from its state. Without it a screen reader reads `aria-valuenow`, the raw number
     */
    readonly valueText = input<
        ((state: ChartBrushHandleState<T>) => string) | undefined
    >();
    /** the handle's state, null while it is not shown */
    readonly state: Signal<ChartBrushHandleState<T> | null>;

    constructor() {
        const element = injectHost<SVGRectElement>();
        const internal = injectChartInternal();
        const view = chartBrush(internal);
        const range = computed(() => {
            const axisId = this.axisId() as string | undefined;
            return view()?.ranges.find(
                (entry) => axisId === undefined || entry.axisId === axisId,
            );
        });
        const brushing = engineValue(internal, ["gesture", "view"], (engine) =>
            engine.is("brushing"),
        );
        const plot = engineValue(
            internal,
            ["view"],
            (engine) => engine.get("view").plot,
        );
        const extent = chartValue(
            internal,
            ["view"],
            ({ engine, model }) => {
                const id = range()?.axisId;
                return id === undefined
                    ? undefined
                    : (model.get("axis-extent-by", { axisId: id }) ??
                          engine.get("view").axisBy[id]?.domain);
            },
            sameRange,
        );
        // the element is the engine's handle of its axis' range while there is one
        const axisId = computed(() => range()?.axisId);
        afterRenderEffect((onCleanup) => {
            const { engine } = internal.current();
            const id = axisId();
            const edge = this.edge();
            if (id === undefined) return;
            untracked(() =>
                onCleanup(
                    engine.adapter.attachBrushHandle(element, {
                        axisId: id,
                        edge,
                    }),
                ),
            );
        });
        const place = computed(() => {
            const drawn = view();
            const own = range();
            if (!drawn || !own) return null;
            return {
                own,
                place: brushHandlePlace({
                    view: drawn,
                    range: own,
                    edge: this.edge(),
                    plot: plot(),
                    size: this.size() ?? 8,
                    extent: extent(),
                }),
            };
        });
        this.state = computed((): ChartBrushHandleState | null => {
            const placed = place();
            if (!placed) return null;
            const { own, place: at } = placed;
            return {
                axisId: own.axisId,
                dimension: own.dimension,
                edge: this.edge(),
                value: at.value,
                position: at.position,
                outside: at.outside,
                range: own,
                brushing: brushing(),
            };
        }) as unknown as Signal<ChartBrushHandleState<T> | null>;
        bindPresence(element, () => this.state() !== null);
        bindAttributes(element, () => {
            const state = this.state() as ChartBrushHandleState | null;
            const placed = place();
            if (!state || !placed) return {};
            const at = placed.place;
            const valueText = this.valueText() as
                | ((state: ChartBrushHandleState) => string)
                | undefined;
            return {
                ...dataAttributes({
                    "charts-part": "brush-handle",
                    "axis-id": state.axisId,
                    dimension: state.dimension,
                    edge: state.edge,
                    brushing: state.brushing,
                    outside: state.outside,
                }),
                ...attributeValues({
                    "aria-orientation":
                        state.dimension === "x" ? "horizontal" : "vertical",
                    "aria-valuemin": at.min,
                    "aria-valuemax": at.max,
                    "aria-valuenow": state.value,
                    "aria-valuetext": valueText?.(state),
                    x: at.x,
                    y: at.y,
                    width: at.width,
                    height: at.height,
                }),
            };
        });
        bindBaseAttributes(element, () => ({
            role: "slider",
            tabindex: "0",
            "pointer-events": "all",
        }));
    }
}
