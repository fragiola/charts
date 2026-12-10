<script module lang="ts">
    import type { ChartTypes, SeriesKind, SeriesView } from "@fragiola/charts";
    import type { Snippet } from "svelte";
    import type { ClassValue } from "svelte/elements";
    import type { ChartSeriesState } from "../runes/use-chart-series.svelte.js";
    import type { SvgPartProps } from "../utils/render.js";

    /** The series layer's state. */
    export interface ChartSeriesLayerState {
        readonly count: number;
    }

    export type ChartSeriesProps<T extends ChartTypes = ChartTypes> = SvgPartProps<
        ChartSeriesLayerState,
        SVGGElement
    > & {
        /** only the series of these kinds */
        kind?: SeriesKind | readonly SeriesKind[] | undefined;
        /**
         * called once per visible series, inside its `g` (`{#snippet children(series)}`); a
         * series whose geometry is unchanged is not drawn again. Without it, each series is drawn
         * by the bare part of its kind: a `Chart.Line`, a `Chart.Area` under its `Chart.Line`,
         * `Chart.Bars`, `Chart.Points`, or a rule's `Chart.Rules` under its `Chart.Points`
         */
        children?: Snippet<[SeriesView<T>]> | undefined;
        /** the class of each series' `g` (any of Svelte's forms), or a function of its state */
        itemClass?:
            | ClassValue
            | ((state: ChartSeriesState<T>) => ClassValue)
            | null
            | undefined;
    };
</script>

<!--
    @component
    `Chart.Series`: the series layer (a `g` clipped to the plot), and a `g` per visible series
    (`data-charts-part="series"`, `data-series-id`, `data-series-index`, `data-kind`,
    `data-selected`) around the app's `children` snippet for it.
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import { useEngineValue } from "../runes/internal.svelte.js";
    import { findPlotClip } from "../utils/context.js";
    import { elementProps, refProps, type RenderedProps } from "../utils/render.js";
    import SeriesItem from "./series-item.svelte";

    let {
        kind,
        children,
        itemClass,
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartSeriesProps<T> = $props();

    const clipId = findPlotClip();
    const all = useEngineValue(["view"], (engine) => engine.get("view").series);
    const series = $derived.by(() => {
        if (kind === undefined) return all.current;
        const kinds: readonly SeriesKind[] = Array.isArray(kind)
            ? kind
            : [kind as SeriesKind];
        return all.current.filter((view) => kinds.includes(view.kind));
    });
    const refs = refProps<SVGGElement>((element) => {
        ref = element;
    });
    const partState = $derived<ChartSeriesLayerState>({ count: series.length });
    const attrs: RenderedProps<SVGGElement> = $derived(
        elementProps({
            rest,
            className,
            style,
            state: partState,
            own: {
                "data-charts-part": "series-layer",
                "clip-path": clipId ? `url(#${clipId})` : undefined,
                ...refs,
            },
        }),
    );
</script>

{#snippet content()}
    {#each series as view (view.seriesId)}
        <SeriesItem
            series={view}
            itemClass={itemClass as never}
            draw={children as Snippet<[SeriesView]> | undefined}
        />
    {/each}
{/snippet}

{#if render}
    {@render render({ props: attrs, state: partState, children: content })}
{:else}
    <g {...attrs}>{@render content()}</g>
{/if}
