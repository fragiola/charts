<script lang="ts">
    import { Chart } from "@fragiola/charts-svelte";
    import { chartFormat } from "@fragiola/charts-svelte/format";
    import { demo } from "../_kit/data";
    import BrushSelection from "./brush-selection.svelte";
    import { styles } from "./styles";

    // Brushing selects. A drag draws a rectangle over both axes (`dragAction="brush"` and
    // `brushAxisIds`), and the app turns what it holds into the selection: `pointsInBrush` lists
    // the points inside, and `selection.set` makes them the selection, so the points carry
    // `data-selected` and an undo stack or a URL writer sees an ordinary command. The brush itself
    // only marks the region; the selection is the app's choice. Escape clears the brush and keeps
    // the selection; the button clears both.

    const series = [{ kind: "scatter", x: "height", y: "weight" }] as const;
    const brushAxes = ["x", "y"];
    const chartValues = chartFormat({ locale: "en" });

    const rows = demo.measurements(160);
</script>

<figure class={styles.figure}>
    <figcaption class={styles.caption}>Height (cm) and weight (kg) of 160 people</figcaption>
    <Chart.Root
        {rows}
        {series}
        format={chartValues}
        dragAction="brush"
        brushAxisIds={brushAxes}
        data-testid="chart"
        class={styles.root}
    >
        <!-- inside the root, where `useChart` finds the model -->
        <BrushSelection />
        <div class={styles.frame}>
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
                <Chart.Brush class={styles.brush} />
                <Chart.FocusIndicator r={6} class={styles.focusIndicator} />
            </Chart.Plot>
        </div>
    </Chart.Root>
</figure>
