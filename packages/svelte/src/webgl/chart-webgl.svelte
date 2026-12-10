<script module lang="ts">
    import type { SeriesKind } from "@fragiola/charts";
    import type { WebglHost, WebglPainter } from "@fragiola/charts/webgl";
    import type { ChartGesture } from "../runes/use-chart-gesture.svelte.js";
    import type { HtmlPartProps } from "../utils/render.js";

    /** The WebGL canvas' state: the gesture under way. */
    export type ChartWebglState = ChartGesture;

    export type ChartWebglProps = HtmlPartProps<ChartWebglState, HTMLCanvasElement> & {
        /** only the series of these kinds (read on mount); default every kind */
        kind?: SeriesKind | readonly SeriesKind[] | undefined;
        /** frames, pixel ratio, theme, style and the WebGL context; default: the canvas' window */
        host?: WebglHost | undefined;
        /** the painter (its `paint-stats`, `run("refresh-tokens")`), null once unmounted (`bind:painter`) */
        painter?: WebglPainter | null | undefined;
    };
</script>

<!--
    @component
    `ChartWebgl` (`@fragiola/charts-svelte/webgl`, the opt-in entry): a `canvas` over the whole root
    that the core's WebGL painter draws the series on (scatter, line, area and bar), from the
    chart's data uploaded once and zoomed by uniforms. Like `ChartCanvas` it takes no input and has
    no accessible content: `Chart.Plot` over it takes the gestures and draws the hovered, selected
    and focused points. Styled by the same CSS custom properties as the canvas' token mode.
-->
<script lang="ts">
    import { createWebglPainter } from "@fragiola/charts/webgl";
    import PainterCanvas from "../utils/painter-canvas.svelte";

    let {
        kind,
        host,
        painter = $bindable(null),
        ref = $bindable(),
        ...rest
    }: ChartWebglProps = $props();
</script>

<PainterCanvas
    {...rest}
    part="webgl"
    gesture
    create={({ engine, model, data }, canvas) =>
        createWebglPainter({
            engine,
            model,
            data,
            canvas,
            ...(host ? { host } : {}),
            ...(kind !== undefined ? { kind } : {}),
        })}
    bind:painter
    bind:ref
/>
