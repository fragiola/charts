<script module lang="ts">
    import type { ChartTypes, Tick } from "@fragiola/charts";
    import type { Snippet } from "svelte";
    import type { ChartAxisState } from "../runes/use-chart-axis.svelte.js";
    import type { ChartTickFormatter } from "../utils/context.js";

    export interface ChartAxisTicksProps<T extends ChartTypes = ChartTypes> {
        /**
         * called per tick (`{#snippet children(tick, axis)}`): a `Chart.AxisTick` with the app's
         * mark and text. Without it, every tick is a `Chart.AxisTick` holding a
         * `Chart.AxisTickMark` and, when `format` is given, a `Chart.AxisTickLabel` with its value
         */
        children?: Snippet<[Tick, ChartAxisState<T>]> | undefined;
        /**
         * the default ticks' labels: a formatter of the axis' values. The main entry formats
         * nothing itself: an app passes its own (`Chart.Root`'s `format` gives the default axis
         * one)
         */
        format?: ChartTickFormatter<T> | undefined;
    }
</script>

<!--
    @component
    `Chart.AxisTicks`: an axis' ticks, inside `Chart.Axis` (beside `Chart.AxisLine`). It renders no
    element of its own: a `Chart.AxisTick` per tick, the app's (the `children` snippet) or the
    default one.
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import { useChart } from "../runes/use-chart.svelte.js";
    import { useModelValue } from "../runes/internal.svelte.js";
    import { useAxisContext } from "../utils/axis-context.js";
    import type { ChartTickFormatter as Formatter } from "../utils/context.js";
    import ChartAxisTick from "./chart-axis-tick.svelte";
    import ChartAxisTickLabel from "./chart-axis-tick-label.svelte";
    import ChartAxisTickMark from "./chart-axis-tick-mark.svelte";

    let { children, format }: ChartAxisTicksProps<T> = $props();

    const context = useAxisContext("AxisTicks");
    const chart = useChart();
    const axis = $derived(context.axis as ChartAxisState<T>);
    const categories = useModelValue(
        () => chart.model.get("axis-by", { id: context.axis.axisId })?.categories,
    );
    const labels = $derived.by(() => {
        if (!format || children || !axis.axis) return [];
        const by = format as unknown as Formatter;
        const list = categories.current;
        return by(
            context.axis.axis as NonNullable<ChartAxisState["axis"]>,
            list ? { categories: list } : {},
        );
    });
</script>

{#each axis.ticks as tick, index (tick.value)}
    {#if children}
        {@render children(tick, axis)}
    {:else}
        <ChartAxisTick {tick}>
            <ChartAxisTickMark />
            {#if format}
                <ChartAxisTickLabel lines={labels[index]?.lines ?? []} />
            {/if}
        </ChartAxisTick>
    {/if}
{/each}
