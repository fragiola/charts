<!--
    The chart of tests/a11y.test.ts: a root over LINES with a plot, its focus indicator and a live
    region; a legend of items and a tooltip with `legend`; its chart handed to the test through
    `capture`. With `announce` and no `format`, the root's own live region only.
-->
<script lang="ts">
    import {
        type AnnounceFormatter,
        Chart,
        type ChartContextValue,
        type ChartData,
        type ChartEngineOptions,
        type ChartFocus,
        type NavigationOptions,
    } from "../../src/index.js";
    import Capture from "./capture.svelte";
    import { createData, fakeHost, LINES } from "./chart.js";

    let {
        format,
        announce,
        throttleMs,
        data = createData(),
        announceData,
        role,
        navigation,
        keymap,
        onfocuschange,
        legend = false,
        capture,
    }: {
        format?: AnnounceFormatter | undefined;
        announce?: AnnounceFormatter | undefined;
        throttleMs?: number | undefined;
        data?: ChartData;
        announceData?: number | false | undefined;
        role?: string | undefined;
        navigation?: NavigationOptions | undefined;
        keymap?: ChartEngineOptions["keymap"] | undefined;
        onfocuschange?: ((focus: ChartFocus) => void) | undefined;
        legend?: boolean;
        capture?: ((chart: ChartContextValue) => void) | undefined;
    } = $props();

    const host = fakeHost();
</script>

<Chart.Root
    document={LINES}
    {data}
    {host}
    {announceData}
    {announce}
    {navigation}
    {keymap}
    {onfocuschange}
    insets={{ start: 40, bottom: 20 }}
>
    <Chart.Plot aria-label="Temperature" {role}>
        <Chart.FocusIndicator class="ring" />
    </Chart.Plot>
    {#if legend}
        <Chart.Legend aria-label="Series">
            {#snippet children(series)}
                <Chart.LegendItem seriesId={series.id}>Series {series.id}</Chart.LegendItem>
            {/snippet}
        </Chart.Legend>
        <Chart.Tooltip />
    {/if}
    {#if format}
        <Chart.LiveRegion class="sr-only" {format} {throttleMs} />
    {/if}
    {#if capture}<Capture {capture} />{/if}
</Chart.Root>
