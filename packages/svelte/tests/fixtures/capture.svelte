<!-- Hands the chart of the enclosing root to the test (its getters follow the root). -->
<script lang="ts">
    import { type ChartContextValue, useChart } from "../../src/index.js";

    let { capture }: { capture: (chart: ChartContextValue) => void } = $props();

    const chart = useChart();
    // svelte-ignore state_referenced_locally
    capture(chart);
</script>
