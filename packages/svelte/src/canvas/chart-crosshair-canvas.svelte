<script module lang="ts">
    import type {
        CanvasHost,
        CrosshairPainter,
        CrosshairPaintFunction,
    } from "@fragiola/charts/canvas";
    import type { HtmlPartProps } from "../utils/render.js";

    /** The crosshair canvas has no state of its own: a pointer move never renders it again. */
    export type ChartCrosshairCanvasState = Record<never, never>;

    export type ChartCrosshairCanvasProps = HtmlPartProps<
        ChartCrosshairCanvasState,
        HTMLCanvasElement
    > & {
        /**
         * the lines through the hovered point: the vertical one (`"x"`, default), the horizontal
         * one (`"y"`), `"both"` or `"none"`; read on mount
         */
        lines?: "x" | "y" | "both" | "none" | undefined;
        /** a ring on the hovered point (default true); read on mount */
        marker?: boolean | undefined;
        /**
         * draws the crosshair instead of the tokens (`--charts-crosshair-*` on this element); a
         * new function repaints, a stable one never does
         */
        paint?: CrosshairPaintFunction | undefined;
        /** frames, pixel ratio, theme and style; default: the canvas' window (read on mount) */
        host?: CanvasHost | undefined;
        /** the painter (`get("paint-stats")`, `run("repaint")`), null once unmounted (`bind:painter`) */
        painter?: CrosshairPainter | null | undefined;
    };
</script>

<!--
    @component
    `ChartCrosshairCanvas` (`@fragiola/charts-svelte/canvas`): the crosshair on a `canvas` over the
    whole root, drawn by the core's crosshair painter straight from the engine's hover, with no
    Svelte render and no DOM change per pointer move. For charts whose marks are painted
    (`ChartCanvas`, `ChartWebgl`) and whose hover must cost nothing; `Chart.Crosshair` is the SVG
    one, styled by CSS. Its look is tokens on this element (`--charts-crosshair-color`, `-width`,
    `-dash`, `-marker-size`, `-marker-color`, `-marker-width`, `-marker-fill`) or `paint`. It is
    decoration: the tooltip, the focus and everything a screen reader meets stay in the DOM.
-->
<script lang="ts">
    import { createCrosshairPainter } from "@fragiola/charts/canvas";
    import PainterCanvas from "../utils/painter-canvas.svelte";

    let {
        lines,
        marker,
        paint,
        host,
        painter = $bindable(null),
        ref = $bindable(),
        ...rest
    }: ChartCrosshairCanvasProps = $props();
</script>

<PainterCanvas
    {...rest}
    part="crosshair-canvas"
    create={({ engine }, canvas) =>
        createCrosshairPainter({
            engine,
            canvas,
            ...(lines ? { lines } : {}),
            ...(marker !== undefined ? { marker } : {}),
            ...(host ? { host } : {}),
            // the function given now, whichever it is
            ...(paint !== undefined
                ? { paint: (context, state) => paint?.(context, state) }
                : {}),
        })}
    deps={() => paint !== undefined}
    follow={{
        read: () => paint,
        run: (made: CrosshairPainter) => made.run("repaint"),
    }}
    bind:painter
    bind:ref
/>
