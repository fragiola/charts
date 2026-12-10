<script lang="ts">
    import { Chart } from "@fragiola/charts-svelte";
    import { chartFormat } from "@fragiola/charts-svelte/format";
    import { demo } from "../_kit/data";
    import { styles } from "./styles";

    // A scatter plot from rows in no order: two number fields, a point per row. Both axes keep the
    // data's own ends (a scatter is not measured from zero) and both have gridlines. The points
    // are SVG circles here; for thousands of them, see the canvas example.

    const series = [{ kind: "scatter", x: "height", y: "weight" }] as const;
    const format = chartFormat({ locale: "en" });

    const rows = demo.measurements(160);
</script>

<figure class={styles.figure}>
    <figcaption class={styles.caption}>Height (cm) and weight (kg) of 160 people</figcaption>
    <Chart.Root {rows} {series} {format} class={styles.root}>
        <Chart.Plot
            aria-label="Weight against height for 160 people"
            aria-roledescription="scatter plot"
            class={styles.plot}
        >
            <Chart.Gridlines axisId="x" lineClass={styles.gridline} />
            <Chart.Gridlines axisId="y" lineClass={styles.gridline} />
            <Chart.Series class={styles.series} />
            <Chart.Axis axisId="x" class={styles.axis} />
            <Chart.Axis axisId="y" class={styles.axis} />
            <Chart.FocusIndicator r={6} class={styles.focusIndicator} />
        </Chart.Plot>
        <Chart.Tooltip data-testid="tooltip" class={styles.tooltip} />
    </Chart.Root>
</figure>
