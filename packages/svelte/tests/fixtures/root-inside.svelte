<!-- A selector of the enclosing root: each value it takes is pushed to `seen`. -->
<script lang="ts">
    import { type ChartState, useChartSelector } from "../../src/index.js";

    let { seen }: { seen: boolean[] } = $props();

    const zoomed = useChartSelector(
        (state: ChartState) => Object.keys(state.viewport).length > 0,
    );
    $effect.pre(() => {
        seen.push(zoomed.current);
    });
</script>
