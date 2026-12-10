<script module lang="ts">
    import type {
        Brush,
        ChartBrushView,
        ChartTypes,
        PlotRect,
    } from "@fragiola/charts";
    import type { SvgPartProps } from "../utils/render.js";

    /** The brush's state. */
    export interface ChartBrushState<T extends ChartTypes = ChartTypes> {
        readonly brush: Brush<T>;
        /** the region as drawn: its rectangle and its ranges in pixels */
        readonly view: ChartBrushView<T>;
        readonly plot: PlotRect;
        /** a brush gesture is under way (a drag of the body or of a handle, or a brush drag) */
        readonly brushing: boolean;
    }

    export type ChartBrushProps<T extends ChartTypes = ChartTypes> = SvgPartProps<
        ChartBrushState<T>,
        SVGRectElement,
        // `focusable` is the part's own (SVG's attribute of that name is not: it is never forwarded)
        "x" | "y" | "width" | "height" | "focusable"
    > & {
        /**
         * the body is a tab stop too: a `role="slider"` whose value is the first drawn range's
         * lower end, moved by the arrow keys (a tenth of the plot with Shift), Home and End. Its
         * name (`aria-label`) is the app's. Default false: the body moves by the pointer only
         */
        focusable?: boolean | undefined;
        /**
         * the app's words for the body's value (`aria-valuetext`, with `focusable`: the range as
         * a sentence), from its state
         */
        valueText?: ((state: ChartBrushState<T>) => string) | undefined;
    };

    export const sameRange = (
        a: readonly [number, number] | undefined,
        b: readonly [number, number] | undefined,
    ) => a === b || (a !== undefined && a[0] === b?.[0] && a[1] === b?.[1]);
</script>

<!--
    @component
    `Chart.Brush`: the brushed region's `rect` (a brush drag draws it; `brush.set` sets it). A range
    on an x axis alone is a band across the plot's height, one on a y axis alone a band across its
    width, both a rectangle; of several ranges on one dimension the first is drawn. The rectangle
    stays inside the plot. `data-axis-id` is the first drawn range's axis.

    Its body moves the region: a drag on it moves the drawn ranges as they are, kept inside their
    axes' whole extent, and a press on it is not the plot's. With `focusable` it is a slider tab
    stop as well, whose keys move it the way a handle's do. `Chart.BrushHandle` moves one end.
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import { brushSlider } from "@fragiola/charts";
    import { useEngineValue } from "../runes/internal.svelte.js";
    import { useChartBrush } from "../runes/use-chart-brush.svelte.js";
    import { useChartInternal } from "../utils/context.js";
    import {
        attachProps,
        dataAttributes,
        elementProps,
        refProps,
        type RenderedProps,
    } from "../utils/render.js";

    let {
        focusable,
        valueText,
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartBrushProps<T> = $props();

    const internal = useChartInternal();
    const brush = useChartBrush<T>();
    const plot = useEngineValue(["view"], (engine) => engine.get("view").plot);
    const brushing = useEngineValue(["gesture", "view"], (engine) =>
        engine.is("brushing"),
    );
    const axisId = $derived(brush.current?.ranges[0]?.axisId as string | undefined);
    // the first range's axis' whole extent: the slider's ends, as a handle's
    const extent = useEngineValue(
        ["view"],
        (engine) =>
            axisId === undefined
                ? undefined
                : (internal.chart.model.get("axis-extent-by", { axisId }) ??
                  engine.get("view").axisBy[axisId]?.domain),
        sameRange,
    );
    // a log axis' body moves by ratio: the range keeps its ends' ratio, not their difference
    const log = useEngineValue(
        ["view"],
        (engine) =>
            axisId !== undefined &&
            engine.get("view").axisBy[axisId]?.scale.kind === "log",
    );
    const attach = attachProps<SVGRectElement>((element) =>
        internal.chart.engine.adapter.attachBrushBody(element),
    );
    const refs = refProps<SVGRectElement>((element) => {
        ref = element;
    });
    const partState = $derived.by((): ChartBrushState<T> | null => {
        const view = brush.current;
        if (!view) return null;
        return {
            brush: view.brush,
            view,
            plot: plot.current,
            brushing: brushing.current,
        };
    });
    const attrs: RenderedProps<SVGRectElement> | null = $derived.by(() => {
        const state = partState;
        if (!state) return null;
        const { view } = state;
        const first = view.ranges[0];
        const slider =
            focusable && first
                ? brushSlider(first, extent.current, log.current)
                : null;
        return elementProps({
            rest,
            className,
            style,
            state,
            own: {
                ...dataAttributes({
                    "charts-part": "brush",
                    "axis-id": axisId,
                    brushing: state.brushing,
                }),
                ...(slider
                    ? {
                          role: "slider",
                          tabindex: 0,
                          "aria-orientation": slider.orientation,
                          "aria-valuenow": slider.now,
                          "aria-valuemin": slider.min,
                          "aria-valuemax": slider.max,
                          ...(valueText
                              ? { "aria-valuetext": valueText(state) }
                              : {}),
                      }
                    : {}),
                x: view.x,
                y: view.y,
                width: view.width,
                height: view.height,
                // a transparent body still takes the pointer
                "pointer-events": "all",
                ...attach,
                ...refs,
            },
        });
    });
</script>

{#if partState && attrs}
    {#if render}
        {@render render({ props: attrs, state: partState, children: empty })}
    {:else}
        <rect {...attrs} />
    {/if}
{/if}

{#snippet empty()}{/snippet}
