<script module lang="ts">
    import type { ChartRuleDatum, ChartTypes, SeriesView } from "@fragiola/charts";
    import type { Snippet } from "svelte";

    export interface ChartRulesProps<T extends ChartTypes = ChartTypes> {
        /** the series (default: the enclosing `Chart.Series` call's) */
        series?: SeriesView<T> | undefined;
        /** called per drawn rule (`{#snippet children(rule)}`; default: a bare `Chart.Rule`) */
        children?: Snippet<[ChartRuleDatum<T>]> | undefined;
        /** the default rules' caps across each end, in pixels (`Chart.Rule`'s `cap`; default none) */
        cap?: number | undefined;
        /**
         * the most rules drawn as elements: a series drawing more renders none (a canvas' job).
         * Default 5000
         */
        max?: number | undefined;
    }
</script>

<!--
    @component
    `Chart.Rules`: a rule series' segments, one `Chart.Rule` (or the app's `children`) per point
    that has a value and a base: a lollipop's stems, a dumbbell's bars, error bars. More than
    `max` render none. It renders no element of its own.
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import { ruleSegments } from "@fragiola/charts";
    import { useSeriesView } from "../runes/internal.svelte.js";
    import { useChartInternal } from "../utils/context.js";
    import ChartRule from "./chart-rule.svelte";

    let { series, children, cap, max }: ChartRulesProps<T> = $props();

    const internal = useChartInternal();
    const view = useSeriesView(() => series as SeriesView | undefined);
    const rules = $derived(
        ruleSegments(view.current, internal.chart.data, max ?? 5000),
    );
</script>

{#each rules as rule (rule.index)}
    {#if children}
        {@render children(rule as ChartRuleDatum<T>)}
    {:else}
        <ChartRule {rule} {cap} />
    {/if}
{/each}
