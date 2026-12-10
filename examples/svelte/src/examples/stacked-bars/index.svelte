<script lang="ts">
    import { Chart } from "@fragiola/charts-svelte";
    import { chartFormat } from "@fragiola/charts-svelte/format";
    import { styles } from "./styles";

    // Bars piled on each other: `stack: true` on each series is all it takes, and the value axis
    // reaches the stack's total. Hiding a series in the legend closes the pile.

    const sales = [
        { quarter: "Q1", Core: 120, Cloud: 64, Support: 38 },
        { quarter: "Q2", Core: 132, Cloud: 81, Support: 41 },
        { quarter: "Q3", Core: 128, Cloud: 97, Support: 47 },
        { quarter: "Q4", Core: 151, Cloud: 118, Support: 52 },
    ];
    const series = [
        { kind: "bar", x: "quarter", y: "Core", stack: true },
        { kind: "bar", x: "quarter", y: "Cloud", stack: true },
        { kind: "bar", x: "quarter", y: "Support", stack: true },
    ] as const;
    const format = chartFormat({ locale: "en" });
    /** room for the legend over the plot */
    const insets = { top: 40 };
</script>

<figure class={styles.figure}>
    <figcaption class={styles.caption}>
        Revenue by product line per quarter of 2025, thousands of dollars
    </figcaption>
    <Chart.Root rows={sales} {series} {format} {insets} class={styles.root}>
        <Chart.Plot
            aria-label="Revenue per quarter of 2025, the Core, Cloud and Support lines stacked"
            aria-roledescription="bar chart"
            class={styles.plot}
        >
            <Chart.Gridlines axisId="y" lineClass={styles.gridline} />
            <Chart.Series class={styles.series} />
            <Chart.Axis axisId="x" class={styles.axis} />
            <Chart.Axis axisId="y" class={styles.axis} />
            <Chart.FocusIndicator r={6} class={styles.focusIndicator} />
        </Chart.Plot>
        <Chart.Tooltip scope="axis" data-testid="tooltip" class={styles.tooltip} />
        <Chart.Legend role="group" aria-label="Product lines" class={styles.legend} />
    </Chart.Root>
</figure>
