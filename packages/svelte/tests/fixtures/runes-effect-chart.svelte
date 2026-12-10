<!-- A root of rows with a bound selection, around the app's effect of runes-effect.svelte. -->
<script lang="ts">
    import { Chart, type ChartContextValue, type PointRef } from "../../src/index.js";
    import Capture from "./capture.svelte";
    import { fakeHost } from "./chart.js";
    import RunesEffect from "./runes-effect.svelte";

    let {
        runs,
        capture,
        seen,
    }: {
        runs: { count: number };
        capture: (chart: ChartContextValue) => void;
        seen: (selection: readonly PointRef[]) => void;
    } = $props();

    let selection: readonly PointRef[] = $state([]);
    $effect(() => seen(selection));

    const rows = Array.from({ length: 50 }, (_, i) => ({ x: i, y: (i * 7) % 13 }));
    const series = [{ kind: "scatter", x: "x", y: "y" }] as const;
    const host = fakeHost();
</script>

<Chart.Root {rows} {series} {host} bind:selection>
    <Chart.Plot />
    <RunesEffect {runs} />
    <Capture {capture} />
</Chart.Root>
