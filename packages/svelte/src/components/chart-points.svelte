<script module lang="ts">
    import type {
        ChartPointDatum,
        ChartTypes,
        PointShape,
        SeriesView,
    } from "@fragiola/charts";
    import type { Snippet } from "svelte";

    export interface ChartPointsProps<T extends ChartTypes = ChartTypes> {
        /** the series (default: the enclosing `Chart.Series` call's) */
        series?: SeriesView<T> | undefined;
        /**
         * called per drawn point (`{#snippet children(point)}`; default: a bare `Chart.Point`)
         */
        children?: Snippet<[ChartPointDatum<T>]> | undefined;
        /** the default points' shape (`Chart.Point`'s `shape`; default a circle) */
        shape?: PointShape | undefined;
        /**
         * the most points drawn as elements: a series drawing more renders none (a canvas' job).
         * Default 5000
         */
        max?: number | undefined;
        /**
         * which end of each mark: `"value"` (default), or `"base"`, where it starts (a rule's base
         * end: a dumbbell's other head; a ranged area's lower edge)
         */
        end?: "value" | "base" | undefined;
    }
</script>

<!--
    @component
    `Chart.Points`: a series' points, one `Chart.Point` (or the app's `children`) each. For small
    sets: while the series is downsampled (more points than pixels), or draws more than `max`
    points (a large scatter: a canvas' job), it renders none, as a mark per point would be the DOM
    the downsampling avoids. A missing value (`NaN`) draws no point. With `end="base"` the points
    are where each mark starts: a rule's base end, a ranged area's lower edge. It renders no
    element of its own.
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import { drawnPoints } from "@fragiola/charts";
    import { useSeriesView } from "../runes/internal.svelte.js";
    import { useChartInternal } from "../utils/context.js";
    import ChartPoint from "./chart-point.svelte";

    let { series, children, shape, max, end }: ChartPointsProps<T> = $props();

    const internal = useChartInternal();
    const view = useSeriesView(() => series as SeriesView | undefined);
    const points = $derived(
        drawnPoints(
            view.current,
            internal.chart.data,
            max ?? 5000,
            end ?? "value",
        ),
    );
</script>

{#each points as point (point.index)}
    {#if children}
        {@render children(point as ChartPointDatum<T>)}
    {:else}
        <ChartPoint {point} {shape} />
    {/if}
{/each}
