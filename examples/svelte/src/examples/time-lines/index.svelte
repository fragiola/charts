<script lang="ts">
    import { Chart } from "@fragiola/charts-svelte";
    import { chartFormat } from "@fragiola/charts-svelte/format";
    import { demo } from "../_kit/data";
    import { styles } from "./styles";

    // Two series over dates: a `Date` field is a time axis, with its ticks and their labels chosen
    // from the span shown. A series with no `id` takes its field's name, which is what the legend
    // and the tooltip show: the fields are named as they should read. The tooltip and the
    // crosshair show every series at the pointer's day (`scope="axis"`). Wheel zooms, drag pans,
    // a double click resets.

    const series = [
        { kind: "line", x: "day", y: "Solar" },
        { kind: "line", x: "day", y: "Wind" },
    ] as const;
    const format = chartFormat({ locale: "en" });
    /** room for the legend over the plot, and for the two lines of a time axis' labels under it */
    const insets = { top: 40, bottom: 44 };

    const rows = demo.energyRows();
</script>

<figure class={styles.figure}>
    <figcaption class={styles.caption}>Daily output in the first quarter of 2025, MWh</figcaption>
    <Chart.Root {rows} {series} timeZone="UTC" {format} {insets} class={styles.root}>
        <Chart.Plot
            aria-label="Daily output of the solar and wind farms, January to March 2025"
            aria-roledescription="line chart"
            class={styles.plot}
        >
            <Chart.Gridlines axisId="y" lineClass={styles.gridline} />
            <Chart.Series class={styles.series} />
            <Chart.Axis axisId="x" class={styles.axis} />
            <Chart.Axis axisId="y" class={styles.axis} />
            <Chart.Crosshair scope="axis" class={styles.crosshair} />
            <Chart.FocusIndicator r={6} class={styles.focusIndicator} />
        </Chart.Plot>
        <Chart.Tooltip scope="axis" data-testid="tooltip" class={styles.tooltip} />
        <Chart.Legend role="group" aria-label="Series" class={styles.legend} />
    </Chart.Root>
</figure>
