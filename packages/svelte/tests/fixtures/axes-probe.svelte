<!-- `useChartAxis` for the app's own axis: its props on a `g`, its state handed to the test. -->
<script lang="ts">
    import { type ChartAxisState, useChartAxis } from "../../src/index.js";

    let { seen }: { seen: ChartAxisState[] } = $props();

    const axis = useChartAxis("y", "end");
    $effect(() => {
        seen.push(axis.state);
    });
</script>

<g {...axis.props} data-charts-part="own-axis"></g>
