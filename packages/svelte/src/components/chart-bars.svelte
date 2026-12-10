<script module lang="ts">
    import type { BarRect, ChartTypes, SeriesView } from "@fragiola/charts";
    import type { Snippet } from "svelte";

    export interface ChartBarsProps<T extends ChartTypes = ChartTypes> {
        /** the series (default: the enclosing `Chart.Series` call's) */
        series?: SeriesView<T> | undefined;
        /**
         * called per bar (`{#snippet children(bar)}`; default: a bare `Chart.Bar`); a bar whose
         * rectangle is unchanged is not drawn again
         */
        children?: Snippet<[BarRect]> | undefined;
    }
</script>

<!--
    @component
    `Chart.Bars`: a bar series' bars, one `Chart.Bar` (or the app's `children`) per category that
    has a value. Grouped, stacked and horizontal bars are the same part: the document decides
    (`barMode`, `stack`, `orientation`). It renders no element of its own.
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import { useSeriesView } from "../runes/internal.svelte.js";
    import ChartBar from "./chart-bar.svelte";

    let { series, children }: ChartBarsProps<T> = $props();

    const view = useSeriesView(() => series as SeriesView | undefined);
</script>

{#each view.current.bars as bar (bar.index)}
    {#if children}
        {@render children(bar)}
    {:else}
        <ChartBar {bar} />
    {/if}
{/each}
