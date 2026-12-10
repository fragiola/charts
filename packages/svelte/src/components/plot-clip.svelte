<!--
    @component
    @internal The clip path of a `Chart.Plot` or a `Chart.Layer`: the plot area's rectangle, which
    updates when the plot moves only (packages/react's `PlotClip`).
-->
<script lang="ts">
    import { useEngineValue } from "../runes/internal.svelte.js";

    let { id }: { id: string } = $props();

    const plot = useEngineValue(["view"], (engine) => engine.get("view").plot);
</script>

<defs data-charts-part="defs">
    <clipPath {id} data-charts-part="plot-clip">
        <rect
            data-charts-part="plot-clip-rect"
            x={plot.current.x}
            y={plot.current.y}
            width={Math.max(0, plot.current.width)}
            height={Math.max(0, plot.current.height)}
        />
    </clipPath>
</defs>
