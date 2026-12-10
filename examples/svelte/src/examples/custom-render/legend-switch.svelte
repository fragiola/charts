<script lang="ts">
    import { useChartLegendItem } from "@fragiola/charts-svelte";
    import { NAMES } from "./names";
    import { styles } from "./styles";

    // A legend entry built on the rune: your own button, with the part's props and state.

    let { seriesId }: { seriesId: string } = $props();
    const item = useChartLegendItem(() => seriesId);
</script>

<button {...item.props} type="button" class={styles.legendSwitch}>
    <svg aria-hidden="true" viewBox="0 0 20 8" class={styles.swatch(seriesId)}>
        <line x1={1} x2={19} y1={4} y2={4} class={styles.swatchLine(seriesId)} />
    </svg>
    {NAMES[seriesId]}
    <span class={styles.legendState}>{item.state.hidden ? "off" : "on"}</span>
</button>
