<script lang="ts">
    import { Chart, type ChartSeriesState } from "@fragiola/charts-svelte";
    import { chartFormat } from "@fragiola/charts-svelte/format";
    import { demo } from "../_kit/data";
    import OnlyButton from "./only-button.svelte";
    import { series } from "./plans";
    import ShowAll from "./show-all.svelte";
    import { styles } from "./styles";
    import ValueAtPointer from "./value-at-pointer.svelte";

    // A legend that does more than list. It sits beside the chart (a legend is a `div`: put it
    // anywhere inside the root), each entry shows its series' value at the pointer's week
    // (`useChartHoverPoints`), pointing at an entry brings its line forward, and "Only" leaves one
    // series on screen with a single batch of commands. The toggle, its `aria-pressed` and
    // `data-hidden` are the part's, and so are the swatch and the name inside it
    // (`Chart.LegendMarker`, `Chart.LegendLabel`: the series' id); their look, the value and the
    // extra buttons are the app's.

    const numbers = chartFormat({ locale: "en" });
    const insets = { top: 16, bottom: 44 };

    const rows = demo.usersRows();
    /** the entry under the pointer or with the focus: its line comes forward */
    let active = $state<string | null>(null);
    // every line but the active entry's is dimmed
    const seriesClass = (state: ChartSeriesState) =>
        styles.series(active !== null && active !== state.seriesId);
</script>

<figure class={styles.figure}>
    <figcaption class={styles.caption}>Active users per week by plan, first half of 2025</figcaption>
    <Chart.Root
        {rows}
        {series}
        timeZone="UTC"
        format={numbers}
        {insets}
        data-testid="chart"
        class={styles.root}
    >
        <div class={styles.frame}>
            <Chart.Plot
                aria-label="Active users per week on the Free, Team and Business plans"
                aria-roledescription="line chart"
                class={styles.plot}
            >
                <Chart.Gridlines axisId="y" lineClass={styles.gridline} />
                <Chart.Series itemClass={seriesClass} />
                <Chart.Axis axisId="x" class={styles.axis} />
                <Chart.Axis axisId="y" class={styles.axis} />
                <Chart.Crosshair scope="axis" class={styles.crosshair} />
                <Chart.FocusIndicator r={6} class={styles.focusIndicator} />
            </Chart.Plot>
        </div>
        <div class={styles.side}>
            <Chart.Legend role="group" aria-label="Plans" class={styles.legend}>
                {#snippet children(one)}
                    <div class={styles.entry}>
                        <Chart.LegendItem
                            seriesId={one.id}
                            class={styles.item}
                            onpointerenter={() => (active = one.id)}
                            onpointerleave={() => (active = null)}
                            onfocus={() => (active = one.id)}
                            onblur={() => (active = null)}
                        >
                            <Chart.LegendMarker class={styles.swatch} />
                            <Chart.LegendLabel class={styles.name} />
                            <ValueAtPointer seriesId={one.id} />
                        </Chart.LegendItem>
                        <OnlyButton seriesId={one.id} />
                    </div>
                {/snippet}
            </Chart.Legend>
            <ShowAll />
        </div>
    </Chart.Root>
</figure>
