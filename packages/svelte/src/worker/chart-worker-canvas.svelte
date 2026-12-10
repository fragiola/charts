<script module lang="ts">
    import type { SeriesKind } from "@fragiola/charts";
    import type {
        WorkerPainter,
        WorkerPainterHost,
        WorkerPort,
    } from "@fragiola/charts/worker";
    import type { ChartGesture } from "../runes/use-chart-gesture.svelte.js";
    import type { HtmlPartProps } from "../utils/render.js";

    /** The worker canvas' state: the gesture under way. */
    export type ChartWorkerCanvasState = ChartGesture;

    export type ChartWorkerCanvasProps = HtmlPartProps<
        ChartWorkerCanvasState,
        HTMLCanvasElement
    > & {
        /**
         * Starts the worker, a script calling `serveWorkerPainter(self)` (read on mount);
         * undefined: the canvas painter paints on the main thread
         */
        worker: () => WorkerPort | undefined;
        /** only the series of these kinds (read on mount); default every kind (bars are never drawn) */
        kind?: SeriesKind | readonly SeriesKind[] | undefined;
        /** frames, pixel ratio, theme, style and colours; default: the canvas' window */
        host?: WorkerPainterHost | undefined;
        /** the painter (its `paint-stats`, `run("refresh-tokens")`), null once unmounted (`bind:painter`) */
        painter?: WorkerPainter | null | undefined;
    };
</script>

<!--
    @component
    `ChartWorkerCanvas` (`@fragiola/charts-svelte/worker`, the opt-in entry): a `canvas` over the
    whole root handed to a worker that paints the scatter, line and area series (the core's worker
    painter), so the main thread keeps only the engine, the DOM marks and one small message per
    frame. A bar series is not drawn: `painter.get("unsupported")` lists it, for another renderer.
    Like `ChartCanvas` it takes no input and has no accessible content. Styled by the canvas' token
    mode. A canvas is handed to a worker once: when `Chart.Root` makes another engine (another
    document, model, data or gesture option), the part renders another canvas for another worker
    and the old worker is stopped.
-->
<script lang="ts">
    import { createWorkerPainter } from "@fragiola/charts/worker";
    import PainterCanvas from "../utils/painter-canvas.svelte";

    let {
        worker,
        kind,
        host,
        painter = $bindable(null),
        ref = $bindable(),
        ...rest
    }: ChartWorkerCanvasProps = $props();
</script>

<PainterCanvas
    {...rest}
    part="worker-canvas"
    gesture
    perEngine
    create={({ engine, model, data }, canvas) =>
        createWorkerPainter({
            engine,
            model,
            data,
            canvas,
            worker,
            ...(host ? { host } : {}),
            ...(kind !== undefined ? { kind } : {}),
        })}
    bind:painter
    bind:ref
/>
