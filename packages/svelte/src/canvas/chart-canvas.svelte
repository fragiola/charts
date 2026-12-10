<script module lang="ts">
    import type { SeriesKind } from "@fragiola/charts";
    import type {
        CanvasHost,
        CanvasPainter,
        PaintFunction,
    } from "@fragiola/charts/canvas";
    import type { ChartGesture } from "../runes/use-chart-gesture.svelte.js";
    import type { HtmlPartProps } from "../utils/render.js";

    /** The canvas' state: the gesture under way. */
    export type ChartCanvasState = ChartGesture;

    export type ChartCanvasProps = HtmlPartProps<ChartCanvasState, HTMLCanvasElement> & {
        /** paint function mode: draws each series; default token mode (`paintMark`) */
        paint?: PaintFunction | undefined;
        /** only the series of these kinds (read on mount); default: every series */
        kind?: SeriesKind | readonly SeriesKind[] | undefined;
        /** frames, pixel ratio, theme and style; default: the canvas' window (read on mount) */
        host?: CanvasHost | undefined;
        /** the painter (its `paint-stats`, `run("refresh-tokens")`), null once unmounted (`bind:painter`) */
        painter?: CanvasPainter | null | undefined;
        /**
         * From how many scatter points the painter paints progressively (exact frames a chunk at
         * a time, gesture steps from a density pyramid); default 2 000 000, `false` never (read
         * on mount)
         */
        progressive?: number | false | undefined;
    };
</script>

<!--
    @component
    `ChartCanvas` (`@fragiola/charts-svelte/canvas`, the opt-in entry): a `canvas` over the whole
    root the core's painter draws the series on, under `Chart.Plot`. It takes no pointer input: the
    plot over it takes the gestures, and the hovered, selected and focused points are drawn there,
    in SVG. The look comes from CSS custom properties on the canvas (token mode: give it a class
    that sets `--charts-series-<id>-color`, ...) or from `paint`. The painter draws on the engine's
    changes itself, never through a Svelte render.
-->
<script lang="ts">
    import { createCanvasPainter } from "@fragiola/charts/canvas";
    import PainterCanvas from "../utils/painter-canvas.svelte";

    let {
        paint,
        kind,
        host,
        progressive,
        painter = $bindable(null),
        ref = $bindable(),
        ...rest
    }: ChartCanvasProps = $props();
</script>

<PainterCanvas
    {...rest}
    part="canvas"
    gesture
    create={({ engine, model, data }, canvas) =>
        createCanvasPainter({
            engine,
            model,
            data,
            canvas,
            ...(progressive !== undefined ? { progressive } : {}),
            ...(host ? { host } : {}),
            ...(paint ? { paint } : {}),
            ...(kind !== undefined ? { kind } : {}),
        })}
    follow={{
        read: () => paint,
        run: (made: CanvasPainter) => made.run("set-paint", { paint }),
    }}
    data={() => ({ mode: paint ? "paint" : "tokens" })}
    bind:painter
    bind:ref
/>
