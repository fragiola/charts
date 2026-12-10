<script module lang="ts">
    import type { FocusLevel } from "@fragiola/charts";
    import type { Snippet } from "svelte";
    import type { SvgPartProps } from "../utils/render.js";

    /** The plot's state. */
    export interface ChartPlotState {
        readonly zoomed: boolean;
        readonly panning: boolean;
        readonly brushing: boolean;
        readonly zooming: boolean;
        readonly hovering: boolean;
        /** the plot has the DOM focus */
        readonly focused: boolean;
        /** it has it from the keyboard (`:focus-visible`, or a key pressed after a click) */
        readonly focusVisible: boolean;
        /**
         * how deep the keyboard's focus is inside the plot: on the chart itself, on a series, or
         * on a point (`data-focus-level`)
         */
        readonly focusLevel: FocusLevel;
    }

    export type ChartPlotProps = SvgPartProps<ChartPlotState, SVGSVGElement> & {
        /** the SVG parts of the chart, and any SVG of the app's */
        children?: Snippet | undefined;
    };

    const PLOT_STYLE = {
        position: "absolute",
        inset: "0",
        width: "100%",
        height: "100%",
        overflow: "hidden",
    };
</script>

<!--
    @component
    `Chart.Plot`: the `svg` the chart draws in, over the whole root. The engine measures it and
    listens to its gestures (wheel zoom, drag pan, shift-drag brush, hover, click to select, double
    click to reset) and keys (`engine.get("keymap")`).

    It is the chart's one tab stop: `tabindex="0"` and `role="group"` by default; its accessible
    name (`aria-label`) and `aria-roledescription` are the app's text. The series and points have
    no element: the keyboard's focus among them is model state (`data-focus-level`: `chart`,
    `series`, `point`), shown by `Chart.FocusIndicator` and said by `Chart.LiveRegion`.
-->
<script lang="ts">
    import { useEngineValue, useModelValue } from "../runes/internal.svelte.js";
    import { useChartGesture } from "../runes/use-chart-gesture.svelte.js";
    import { setPlotClip, useChartInternal } from "../utils/context.js";
    import {
        attachProps,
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
    }: ChartPlotProps = $props();

    const internal = useChartInternal();
    const uid = $props.id();
    const clipId = `charts-clip-${uid.replace(/[^a-zA-Z0-9_-]/g, "")}`;
    setPlotClip(clipId);
    // the engine attaches to the element (another engine: attached again)
    const attach = attachProps<SVGSVGElement>((element) =>
        internal.chart.engine.adapter.attach(element),
    );
    const zoomed = useModelValue(
        (state) => Object.keys(state.viewport).length > 0,
    );
    const hovering = useEngineValue(["hover"], (engine) =>
        engine.is("hovering"),
    );
    const focused = useEngineValue(["focus"], (engine) => engine.is("focused"));
    const focusVisible = useEngineValue(["focus"], (engine) =>
        engine.is("focus-visible"),
    );
    const focusLevel = useModelValue(
        (state): FocusLevel =>
            state.focusedPoint
                ? "point"
                : state.focusedSeriesId !== undefined
                  ? "series"
                  : "chart",
    );
    const gesture = useChartGesture();
    const refs = refProps<SVGSVGElement>((element) => {
        ref = element;
    });
    const partState = $derived<ChartPlotState>({
        zoomed: zoomed.current,
        hovering: hovering.current,
        focused: focused.current,
        focusVisible: focusVisible.current,
        focusLevel: focusLevel.current,
        panning: gesture.current.panning,
        brushing: gesture.current.brushing,
        zooming: gesture.current.zooming,
    });
    const attrs: RenderedProps<SVGSVGElement> = $derived(
        elementProps({
            rest,
            className,
            style,
            state: partState,
            own: {
                ...dataAttributes({
                    "charts-part": "plot",
                    zoomed: partState.zoomed,
                    hovering: partState.hovering,
                    focused: partState.focused,
                    "focus-visible": partState.focusVisible,
                    "focus-level": partState.focusLevel,
                    panning: partState.panning,
                    brushing: partState.brushing,
                    zooming: partState.zooming,
                }),
                tabindex: 0,
                role: "group",
                ...attach,
                ...refs,
            },
            structural: PLOT_STYLE,
        }),
    );
</script>

{#snippet content()}
    <PlotClip id={clipId} />
    {@render children?.()}
{/snippet}

{#if render}
    {@render render({ props: attrs, state: partState, children: content })}
{:else}
    <svg {...attrs}>{@render content()}</svg>
{/if}
