<script module lang="ts">
    import type { Mark, MarkStyle } from "@fragiola/charts";
    import type { CanvasHost, MarksPainter } from "@fragiola/charts/canvas";
    import type { ChartGesture } from "../runes/use-chart-gesture.svelte.js";
    import type { HtmlPartProps } from "../utils/render.js";

    /** The marks canvas' state: the gesture under way. */
    export type ChartMarksCanvasState = ChartGesture;

    export type ChartMarksCanvasProps = HtmlPartProps<
        ChartMarksCanvasState,
        HTMLCanvasElement
    > & {
        /** a mark's look, or null to skip it; a new function repaints, a stable one never does */
        markStyle: (mark: Mark) => MarkStyle | null;
        /** frames and pixel ratio; default: the canvas' window (read on mount) */
        host?: CanvasHost | undefined;
        /** the painter (its `stats()`), null once unmounted (`bind:painter`) */
        painter?: MarksPainter | null | undefined;
    };
</script>

<!--
    @component
    `ChartMarksCanvas` (`@fragiola/charts-svelte/canvas`): a `canvas` over the whole root the core's
    marks painter draws a layout's marks on (a large network, a dense heatmap), under `Chart.Plot`.
    The hovered, selected and focused marks stay in SVG over it (`Chart.Marks hovered`,
    `Chart.Marks selected`, `Chart.FocusIndicator`). The look is the app's `markStyle`.
-->
<script lang="ts">
    import { createMarksPainter } from "@fragiola/charts/canvas";
    import PainterCanvas from "../utils/painter-canvas.svelte";

    let {
        markStyle,
        host,
        painter = $bindable(null),
        ref = $bindable(),
        ...rest
    }: ChartMarksCanvasProps = $props();
</script>

<PainterCanvas
    {...rest}
    part="marks-canvas"
    gesture
    create={({ engine }, canvas) =>
        createMarksPainter({
            engine,
            canvas,
            // the function given now, whichever it is
            style: (mark) => markStyle(mark),
            ...(host ? { host } : {}),
        })}
    follow={{
        read: () => markStyle,
        run: (made: MarksPainter) => made.run("repaint"),
    }}
    bind:painter
    bind:ref
/>
