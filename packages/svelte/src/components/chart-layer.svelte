<script module lang="ts">
    import type { Snippet } from "svelte";
    import type { ChartGesture } from "../runes/use-chart-gesture.svelte.js";
    import type { SvgPartProps } from "../utils/render.js";

    /** A layer's state: the gesture under way. */
    export type ChartLayerState = ChartGesture;

    export type ChartLayerProps = SvgPartProps<ChartLayerState, SVGSVGElement> & {
        /** the SVG parts drawn under a canvas (gridlines, bands) */
        children?: Snippet | undefined;
    };

    const LAYER_STYLE = {
        position: "absolute",
        inset: "0",
        width: "100%",
        height: "100%",
        overflow: "hidden",
        "pointer-events": "none",
    };
</script>

<!--
    @component
    `Chart.Layer`: an `svg` over the whole root, like `Chart.Plot`, that takes no pointer input
    (`pointer-events: none`), for the SVG parts that go *under* a canvas (gridlines, bands). The
    layers stack in document order: a `Chart.Layer`, then a canvas, then `Chart.Plot` on top, which
    takes the gestures and holds the axes, crosshair, brush and selection over the marks.
-->
<script lang="ts">
    import { useChartGesture } from "../runes/use-chart-gesture.svelte.js";
    import { setPlotClip } from "../utils/context.js";
    import {
        dataAttributes,
        elementProps,
        refProps,
        type RenderedProps,
    } from "../utils/render.js";
    import PlotClip from "./plot-clip.svelte";

    let {
        children,
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartLayerProps = $props();

    const uid = $props.id();
    const clipId = `charts-clip-${uid.replace(/[^a-zA-Z0-9_-]/g, "")}`;
    setPlotClip(clipId);
    const gesture = useChartGesture();
    const refs = refProps<SVGSVGElement>((element) => {
        ref = element;
    });
    const attrs: RenderedProps<SVGSVGElement> = $derived(
        elementProps({
            rest,
            className,
            style,
            state: gesture.current,
            own: {
                ...dataAttributes({ "charts-part": "layer" }),
                "aria-hidden": "true",
                ...refs,
            },
            structural: LAYER_STYLE,
        }),
    );
</script>

{#snippet content()}
    <PlotClip id={clipId} />
    {@render children?.()}
{/snippet}

{#if render}
    {@render render({ props: attrs, state: gesture.current, children: content })}
{:else}
    <svg {...attrs}>{@render content()}</svg>
{/if}
