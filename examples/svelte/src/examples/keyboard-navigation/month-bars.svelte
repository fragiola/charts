<script lang="ts">
    import { Chart } from "@fragiola/charts-svelte";
    import { styles } from "./styles";

    // One product line's bars, in the colour of the enclosing series (its class is
    // `Chart.Series`' `itemClass`, from the series' state).
</script>

<Chart.Bars>
    {#snippet children(bar)}
        <Chart.Bar {bar} class={styles.bar} />
    {/snippet}
</Chart.Bars>
