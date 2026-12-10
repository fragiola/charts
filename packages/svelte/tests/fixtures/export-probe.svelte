<script lang="ts">
    import { type ChartExport, useChartExport } from "../../src/export.js";

    let { onexport }: { onexport: (exports: ChartExport) => void } = $props();
    // svelte-ignore state_referenced_locally
    onexport(useChartExport());
</script>
