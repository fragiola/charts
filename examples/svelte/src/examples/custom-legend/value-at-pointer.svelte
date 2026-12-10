<script lang="ts">
    import { useChartHoverPoints } from "@fragiola/charts-svelte";
    import { format } from "../_kit/format";
    import { styles } from "./styles";

    // A series' value at the pointer's week; a dash while nothing is hovered or it is hidden.

    let { seriesId }: { seriesId: string } = $props();
    const points = useChartHoverPoints();
    const point = $derived(points.current.find((one) => one.seriesId === seriesId));
</script>

<span class={styles.value}>{point ? format.number(point.y) : "–"}</span>
