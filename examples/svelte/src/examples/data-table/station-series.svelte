<script lang="ts">
    import { Chart } from "@fragiola/charts-svelte";
    import { styles } from "./styles";

    // One station's line and its readings, in the colour of the enclosing series (its class is
    // `Chart.Series`' `itemClass`). Each reading is a point of its own: the line only joins them.
</script>

<Chart.Line class={styles.line} />
<Chart.Points>
    {#snippet children(point)}
        <Chart.Point {point} class={styles.point} />
    {/snippet}
</Chart.Points>
