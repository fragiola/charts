<script lang="ts">
    import { Chart } from "@fragiola/charts-svelte";
    import { chartFormat } from "@fragiola/charts-svelte/format";
    import { styles } from "./styles";

    // A dumbbell: a `rule` series from each team's 2024 score (`base`) to its 2025 score (`x`,
    // the field a horizontal rule measures). The string field is the series' `y`, so the rules
    // stand sideways, one per team, top-down in the rows' order. `Chart.Points` draws the heads
    // at the value ends, and `<Chart.Points end="base">` the ones at the base ends (hollow here).
    // The tooltip writes both values; Up and Down walk the teams.

    const teams = [
        { team: "Platform", before: 62, after: 78 },
        { team: "Payments", before: 71, after: 74 },
        { team: "Search", before: 55, after: 69 },
        { team: "Mobile", before: 80, after: 72 },
        { team: "Support", before: 48, after: 66 },
    ];
    const series = [{ kind: "rule", x: "after", base: "before", y: "team", id: "Score" }] as const;
    const format = chartFormat({ locale: "en" });
    /** room for the team names at the start */
    const insets = { start: 80 };
    /** the score axis from 40 to 90: no head sits on the plot's edge */
    const axes = { x: { extent: [40, 90] } } as const;
</script>

<figure class={styles.figure}>
    <figcaption class={styles.caption}>Team satisfaction score, 2024 to 2025</figcaption>
    <Chart.Root rows={teams} {series} {format} {insets} {axes} height={300} class={styles.root}>
        <Chart.Plot
            aria-label="Team satisfaction score from 2024 to 2025, five teams"
            aria-roledescription="dumbbell chart"
            class={styles.plot}
        >
            <Chart.Gridlines axisId="x" lineClass={styles.gridline} />
            <Chart.Series class={styles.series}>
                {#snippet children()}
                    <Chart.Rules />
                    <Chart.Points end="base">
                        {#snippet children(point)}
                            <Chart.Point {point} class={styles.basePoint} />
                        {/snippet}
                    </Chart.Points>
                    <Chart.Points />
                {/snippet}
            </Chart.Series>
            <Chart.Axis axisId="x" class={styles.axis} />
            <Chart.Axis axisId="y" class={styles.axis} />
            <Chart.FocusIndicator r={7} class={styles.focusIndicator} />
        </Chart.Plot>
        <Chart.Tooltip data-testid="tooltip" class={styles.tooltip} />
    </Chart.Root>
</figure>
