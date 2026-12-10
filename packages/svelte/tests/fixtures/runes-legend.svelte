<!-- The app's own legend toggle: useChartLegendItem's props spread on a button. The id is followed. -->
<script lang="ts">
    import { useChartLegendItem } from "../../src/index.js";

    let { seriesId }: { seriesId: string } = $props();

    const item = useChartLegendItem(() => seriesId);
</script>

<button {...item.props} data-id={item.state.seriesId} data-index-state={item.state.seriesIndex}></button>
