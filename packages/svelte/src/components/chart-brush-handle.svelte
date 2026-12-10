<script module lang="ts">
    import type { ChartBrushRange, ChartTypes } from "@fragiola/charts";
    import type { SvgPartProps } from "../utils/render.js";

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

    export type ChartBrushHandleProps<T extends ChartTypes = ChartTypes> =
        SvgPartProps<
            ChartBrushHandleState<T>,
            SVGRectElement,
            "x" | "y" | "width" | "height"
        > & {
            /** the end of the range it moves: `start` is the range's lower value */
            edge: "start" | "end";
            /** the axis whose range it moves (default: the first drawn range's) */
            axisId?: T["axisId"] | undefined;
            /** its thickness along the axis, in pixels, centred on the range's end (default 8) */
            size?: number | undefined;
            /**
             * the app's words for the handle's value (`aria-valuetext`: a formatted date, a
             * category's name), from its state. Without it a screen reader reads `aria-valuenow`
             */
            valueText?: ((state: ChartBrushHandleState<T>) => string) | undefined;
        };
</script>

<!--
    @component
    `Chart.BrushHandle`: a `rect` on one end of the brushed region that drags that end (and,
    focused, moves it by the arrow keys, a tenth of the plot with Shift, Home and End), through
    `brush.set`. Rendered while the brush has a range on its axis, after `Chart.Brush`:

    ```svelte
    <Chart.Brush />
    <Chart.BrushHandle edge="start" aria-label="Range start" />
    <Chart.BrushHandle edge="end" aria-label="Range end" />
    ```

    The two are a multi-thumb slider: each is a `role="slider"` tab stop with `aria-orientation`
    and `aria-valuenow` in the axis' units, and `aria-valuemin` / `aria-valuemax` from the axis'
    whole extent. An end outside a zoomed view is drawn at the plot's edge, with `data-outside`.
    Its name (`aria-label`), its `aria-valuetext` (`valueText`), its cursor and look are the app's.
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import { brushHandlePlace } from "@fragiola/charts";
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
    import { sameRange } from "./chart-brush.svelte";

    let {
        edge,
        axisId,
        size = 8,
        valueText,
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartBrushHandleProps<T> = $props();

    const internal = useChartInternal();
    const brush = useChartBrush();
    const range = $derived(
        brush.current?.ranges.find(
            (entry) => axisId === undefined || entry.axisId === axisId,
        ),
    );
    const brushing = useEngineValue(["gesture", "view"], (engine) =>
        engine.is("brushing"),
    );
    const plot = useEngineValue(["view"], (engine) => engine.get("view").plot);
    // the axis' whole extent, not the zoomed domain: a handle left outside a zoomed view still has
    // its value between the slider's ends (the data's extent moves with the data: "view")
    const extent = useEngineValue(
        ["view"],
        (engine) =>
            range === undefined
                ? undefined
                : (internal.chart.model.get("axis-extent-by", {
                      axisId: range.axisId,
                  }) ?? engine.get("view").axisBy[range.axisId]?.domain),
        sameRange,
    );
    const rangeAxis = $derived(range?.axisId);
    // another engine, axis or edge: attached again (the attachment reads them)
    const attach = attachProps<SVGRectElement>((element) =>
        rangeAxis === undefined
            ? undefined
            : internal.chart.engine.adapter.attachBrushHandle(element, {
                  axisId: rangeAxis,
                  edge,
              }),
    );
    const refs = refProps<SVGRectElement>((element) => {
        ref = element;
    });
    const place = $derived(
        brush.current && range
            ? brushHandlePlace({
                  view: brush.current,
                  range,
                  edge,
                  plot: plot.current,
                  size,
                  extent: extent.current,
              })
            : null,
    );
    const partState = $derived.by((): ChartBrushHandleState<T> | null => {
        if (!range || !place) return null;
        return {
            axisId: range.axisId,
            dimension: range.dimension,
            edge,
            value: place.value,
            position: place.position,
            outside: place.outside,
            range,
            brushing: brushing.current,
        } as ChartBrushHandleState<T>;
    });
    const attrs: RenderedProps<SVGRectElement> | null = $derived.by(() => {
        const state = partState;
        if (!state || !place) return null;
        return elementProps({
            rest,
            className,
            style,
            state,
            own: {
                ...dataAttributes({
                    "charts-part": "brush-handle",
                    "axis-id": state.axisId as string,
                    dimension: state.dimension,
                    edge,
                    brushing: state.brushing,
                    outside: state.outside,
                }),
                role: "slider",
                tabindex: 0,
                "aria-orientation":
                    state.dimension === "x" ? "horizontal" : "vertical",
                "aria-valuemin": place.min,
                "aria-valuemax": place.max,
                "aria-valuenow": state.value,
                ...(valueText ? { "aria-valuetext": valueText(state) } : {}),
                x: place.x,
                y: place.y,
                width: place.width,
                height: place.height,
                // a transparent handle still takes the pointer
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
