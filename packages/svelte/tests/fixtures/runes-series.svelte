<!-- The app's own element for the enclosing series: its props and its state from useChartSeries. -->
<script lang="ts">
    import { useChartSeries } from "../../src/index.js";

    const series = useChartSeries();
</script>

<path {...series.props} data-index-state={series.state.seriesIndex} data-selected-state={String(series.state.selected)}></path>
