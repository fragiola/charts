<!-- Writes what the hover and brush runes read, as text the test reads. -->
<script lang="ts">
    import {
        useChartBrush,
        useChartHover,
        useChartHoverPoints,
    } from "../../src/index.js";

    const hover = useChartHover();
    const points = useChartHoverPoints();
    const brush = useChartBrush();
</script>

<output data-testid="hover">{hover.current?.target?.seriesId ?? "none"}</output>
<output data-testid="points">{points.current.length}</output>
<output data-testid="brush">{brush.current?.ranges.map((range) => range.axisId).join(",") ?? "none"}</output>
