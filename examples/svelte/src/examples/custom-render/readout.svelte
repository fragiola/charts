<script lang="ts">
    import { useChartHover } from "@fragiola/charts-svelte";
    import { format } from "../_kit/format";
    import { NAMES } from "./names";
    import { styles } from "./styles";

    // A readout outside the plot, fed by the hover rune: only it renders again as the pointer
    // moves.

    const hover = useChartHover();
    const target = $derived(hover.current?.target);
</script>

<output data-testid="readout" class={styles.readout}>
    {target
        ? `${NAMES[target.seriesId]} on ${format.day(target.x)}: ${format.number(target.y)} MWh`
        : "Hover the chart"}
</output>
