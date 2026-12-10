<script module lang="ts">
    import type { ChartContextValue } from "./context.js";
    import type { HtmlPartProps } from "./render.js";

    /**
     * @internal What every painter part gives the canvas it renders: its part name, how it makes
     * its painter, and what the painter follows.
     */
    export type PainterCanvasProps<P, State> = HtmlPartProps<
        State,
        HTMLCanvasElement
    > & {
        /** its `data-charts-part` */
        part: string;
        /** makes the painter on the mounted canvas (the props it reads are read on mount) */
        create: (chart: ChartContextValue, canvas: HTMLCanvasElement) => P;
        /** what else makes another painter, besides another engine (compared with `===`) */
        deps?: (() => unknown) | undefined;
        /** a prop the painter follows (a paint or style function), and what it does when it changes */
        follow?:
            | { read: () => unknown; run: (painter: P) => void }
            | undefined;
        /** its state is the gesture under way (else it has none) */
        gesture?: boolean | undefined;
        /** its other `data-*` attributes */
        data?: (() => Record<string, string | undefined>) | undefined;
        /**
         * a canvas of its own per engine (a canvas handed to a worker is handed once): another
         * engine renders another element
         */
        perEngine?: boolean | undefined;
        /** the painter, while mounted (`bind:painter`) */
        painter?: P | null | undefined;
    };

    /** The structural style of a painted layer: over the whole root, taking no pointer input. */
    const LAYER = {
        position: "absolute",
        inset: "0",
        width: "100%",
        height: "100%",
        "pointer-events": "none",
    };

    const NO_STATE = Object.freeze({});
</script>

<!--
    @component
    @internal What every painter part renders (`ChartCanvas`, `ChartCrosshairCanvas`,
    `ChartMarksCanvas`, `ChartWebgl`, `ChartMarksWebgl`, `ChartWorkerCanvas`): a `canvas` over the
    whole root that a painter of the core draws on, made when the element mounts, made again for
    another engine, and destroyed with the element. The painter draws on the engine's changes
    itself, never through a Svelte render (packages/react's painter components, one shape each).
-->
<script
    lang="ts"
    generics="P extends { destroy(): void; snapshot(): Promise<ImageBitmap> }, State extends object"
>
    import { untrack } from "svelte";
    import { useChartGesture } from "../runes/use-chart-gesture.svelte.js";
    import { useChartInternal } from "./context.js";
    import {
        attachProps,
        dataAttributes,
        elementProps,
        refProps,
        type RenderedProps,
    } from "./render.js";

    let {
        part,
        create,
        deps,
        follow,
        gesture,
        data,
        perEngine,
        painter = $bindable(null),
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: PainterCanvasProps<P, State> = $props();

    const internal = useChartInternal();
    const gestureValue = useChartGesture();
    // the painter now, which a followed prop's change reaches
    let current: P | null = null;
    // the painter, made on the mounted canvas, made again for another engine (or another of
    // `deps`) and destroyed with the element
    // (`deps` as a value: an equal one makes nothing again)
    const remake = $derived(deps?.());
    const attach = attachProps<HTMLCanvasElement>((element) => {
        const chart = internal.chart;
        remake;
        return untrack(() => {
            const made = create(chart, element);
            current = made;
            painter = made;
            // listed for the root's exports while it is mounted
            const listed = { canvas: element, painter: made };
            internal.exports.painters.add(listed);
            return () => {
                internal.exports.painters.delete(listed);
                made.destroy();
                if (current === made) {
                    current = null;
                    painter = null;
                }
            };
        });
    });
    // a new function draws at once; a stable one never repaints
    let followed: { value: unknown } | undefined;
    $effect.pre(() => {
        const value = follow?.read();
        untrack(() => {
            if (followed && followed.value !== value && current) {
                follow?.run(current);
            }
            followed = { value };
        });
    });
    const refs = refProps<HTMLCanvasElement>((element) => {
        ref = element;
    });
    const engine = $derived(internal.chart.engine);
    const partState = $derived(
        (gesture ? gestureValue.current : NO_STATE) as State,
    );
    const attrs: RenderedProps<HTMLCanvasElement> = $derived(
        elementProps({
            rest,
            className,
            style,
            state: partState,
            own: {
                ...dataAttributes({ "charts-part": part, ...data?.() }),
                "aria-hidden": "true",
                ...attach,
                ...refs,
            },
            structural: LAYER,
        }),
    );
</script>

{#snippet layer()}
    {#if render}
        {@render render({ props: attrs, state: partState, children: none })}
    {:else}
        <canvas {...attrs}></canvas>
    {/if}
{/snippet}

{#snippet none()}{/snippet}

{#if perEngine}
    {#key engine}{@render layer()}{/key}
{:else}
    {@render layer()}
{/if}
