<script lang="ts">
    import { Chart } from "@fragiola/charts-svelte";
    import { chartFormat } from "@fragiola/charts-svelte/format";
    import { styles } from "./styles";

    // A chart whose rows come and go. With no rows it is an empty chart, not an error:
    // `Chart.Empty` renders the app's message over the plot while no series has a point. When the
    // rows arrive the same root draws them: nothing is remounted, and nothing here is configured
    // twice.

    const tickets = [
        { day: "Mon", tickets: 14 },
        { day: "Tue", tickets: 22 },
        { day: "Wed", tickets: 17 },
        { day: "Thu", tickets: 25 },
        { day: "Fri", tickets: 11 },
    ];
    const none: typeof tickets = [];
    const series = [{ kind: "bar", x: "day", y: "tickets" }] as const;
    const format = chartFormat({ locale: "en" });

    let loaded = $state(true);
</script>

<figure class={styles.figure}>
    <div class={styles.header}>
        <!-- the caption shares a row with its button, as in the other frameworks' examples -->
        <!-- svelte-ignore a11y_figcaption_parent -->
        <figcaption class={styles.caption}>Support tickets opened this week</figcaption>
        <button type="button" class={styles.button} onclick={() => (loaded = !loaded)}>
            {loaded ? "Clear the data" : "Load the data"}
        </button>
    </div>
    <Chart.Root rows={loaded ? tickets : none} {series} {format} class={styles.root}>
        <Chart.Plot
            aria-label="Support tickets opened per day this week"
            aria-roledescription="bar chart"
            class={styles.plot}
        >
            <Chart.Gridlines axisId="y" lineClass={styles.gridline} />
            <Chart.Series class={styles.series} />
            <Chart.Axis axisId="x" class={styles.axis} />
            <Chart.Axis axisId="y" class={styles.axis} />
            <Chart.FocusIndicator r={6} class={styles.focusIndicator} />
        </Chart.Plot>
        <Chart.Empty class={styles.empty}>No tickets to show yet</Chart.Empty>
        <Chart.Tooltip data-testid="tooltip" class={styles.tooltip} />
    </Chart.Root>
</figure>
