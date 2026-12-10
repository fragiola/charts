<script module lang="ts">
    import type { Mark, MarkStyle } from "@fragiola/charts";
    import type { MarksWebglPainter, WebglHost } from "@fragiola/charts/webgl";
    import type { ChartGesture } from "../runes/use-chart-gesture.svelte.js";
    import type { HtmlPartProps } from "../utils/render.js";

    /** The WebGL marks canvas' state: the gesture under way. */
    export type ChartMarksWebglState = ChartGesture;

    export type ChartMarksWebglProps = HtmlPartProps<
        ChartMarksWebglState,
        HTMLCanvasElement
    > & {
        /** a mark's look, or null to skip it; a new function repaints, a stable one never does */
        markStyle: (mark: Mark) => MarkStyle | null;
        /** frames, pixel ratio and the WebGL context; default: the canvas' window (read on mount) */
        host?: WebglHost | undefined;
        /** the painter (its `stats()`), null once unmounted (`bind:painter`) */
        painter?: MarksWebglPainter | null | undefined;
    };
</script>

<!--
    @component
    `ChartMarksWebgl` (`@fragiola/charts-svelte/webgl`): a `canvas` over the whole root the core's
    WebGL marks painter draws a layout's marks on (any family, from its mark buffers; a viewport
    step sets uniforms only), under `Chart.Plot`. The hovered, selected and focused marks stay in
    SVG over it (`Chart.Marks hovered`, `Chart.Marks selected`, `Chart.FocusIndicator`). The look is
    the app's `markStyle`, as `ChartMarksCanvas`'.
-->
<script lang="ts">
    import { createMarksWebglPainter } from "@fragiola/charts/webgl";
    import PainterCanvas from "../utils/painter-canvas.svelte";

    let {
        markStyle,
        host,
        painter = $bindable(null),
        ref = $bindable(),
        ...rest
    }: ChartMarksWebglProps = $props();
</script>

<PainterCanvas
    {...rest}
    part="marks-webgl"
    gesture
    create={({ engine }, canvas) =>
        createMarksWebglPainter({
            engine,
            canvas,
            // the function given now, whichever it is
            style: (mark) => markStyle(mark),
            ...(host ? { host } : {}),
        })}
    follow={{
        read: () => markStyle,
        run: (made: MarksWebglPainter) => made.run("repaint"),
    }}
    bind:painter
    bind:ref
/>
