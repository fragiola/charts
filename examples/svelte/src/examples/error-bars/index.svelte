<script lang="ts">
    import { Chart } from "@fragiola/charts-svelte";
    import { chartFormat } from "@fragiola/charts-svelte/format";
    import { styles } from "./styles";

    // Error bars: three series over the same months. A range area (`base` to `y`) is the normal
    // band behind the rest, bars are each month's mean, and a `rule` series stands from each
    // month's low (`base`) to its high, at the middle of the month's band, with a cap across
    // each end (`<Chart.Rules cap={10} />`, in pixels). Series are drawn in the order they are
    // given. The tooltip lists every series at the month, each rule with its low.

    const months = [
        { month: "Jan", mean: 42, low: 36, high: 49, normalLow: 35, normalHigh: 50 },
        { month: "Feb", mean: 47, low: 40, high: 55, normalLow: 37, normalHigh: 53 },
        { month: "Mar", mean: 53, low: 45, high: 60, normalLow: 41, normalHigh: 57 },
        { month: "Apr", mean: 58, low: 52, high: 66, normalLow: 46, normalHigh: 62 },
        { month: "May", mean: 64, low: 55, high: 71, normalLow: 52, normalHigh: 67 },
        { month: "Jun", mean: 69, low: 63, high: 77, normalLow: 57, normalHigh: 72 },
    ];
    const series = [
        { kind: "area", x: "month", y: "normalHigh", base: "normalLow", id: "Normal" },
        { kind: "bar", x: "month", y: "mean", id: "Mean" },
        { kind: "rule", x: "month", y: "high", base: "low", id: "Range" },
    ] as const;
    const format = chartFormat({ locale: "en" });
</script>

<figure class={styles.figure}>
    <figcaption class={styles.caption}>
        Daily output per month: mean, low to high, and the normal band
    </figcaption>
    <Chart.Root rows={months} {series} {format} class={styles.root}>
        <Chart.Plot
            aria-label="Daily output per month from January to June, with its range and the normal band"
            aria-roledescription="bar chart with error bars"
            class={styles.plot}
        >
            <Chart.Gridlines axisId="y" lineClass={styles.gridline} />
            <Chart.Series class={styles.series}>
                {#snippet children(view)}
                    {#if view.kind === "rule"}
                        <Chart.Rules cap={10} />
                    {:else if view.kind === "bar"}
                        <Chart.Bars />
                    {:else}
                        <Chart.Area />
                        <Chart.Line />
                        <Chart.Line edge="base" />
                    {/if}
                {/snippet}
            </Chart.Series>
            <Chart.Axis axisId="x" class={styles.axis} />
            <Chart.Axis axisId="y" class={styles.axis} />
            <Chart.FocusIndicator r={6} class={styles.focusIndicator} />
        </Chart.Plot>
        <Chart.Tooltip scope="axis" data-testid="tooltip" class={styles.tooltip} />
    </Chart.Root>
</figure>
