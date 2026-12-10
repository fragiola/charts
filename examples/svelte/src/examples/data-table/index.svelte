<script lang="ts">
    import { Chart, type ChartDocument, type ChartTableSort } from "@fragiola/charts-svelte";
    import { Clickable } from "#/components/atoms/clickable";
    import { demo, STATION_IDS } from "../_kit/data";
    import { format } from "../_kit/format";
    import SortArrow from "./sort-arrow.svelte";
    import StationSeries from "./station-series.svelte";
    import { styles } from "./styles";

    // The chart's data as a table, for whoever reads a table better than a line.
    // `Chart.DataTable` joins the series on x: three stations that report on different weeks
    // still make one table, a row per week and a column per station, with an empty cell where a
    // station has no reading. It sorts by any column (rows with nothing in that column come last,
    // both ways), renders only the rows in view and says the real size with `aria-rowcount`. The
    // order is the app's state here (`bind:sort`), so a button of its own can ask for the wettest
    // weeks. The table is a native `table`; its caption, column names and cells are this file's.

    const NAMES: Record<string, string> = {
        coast: "Coast",
        valley: "Valley",
        peak: "Peak",
    };
    const nameOf = (seriesId: string) => NAMES[seriesId] ?? seriesId;

    const DOCUMENT: ChartDocument = {
        version: 1,
        axes: [
            { id: "week", dimension: "x", scale: "time", timeZone: "UTC" },
            { id: "rain", dimension: "y", scale: "linear", nice: true },
        ],
        series: STATION_IDS.map((id) => ({
            id,
            kind: "line" as const,
            xAxisId: "week",
            yAxisId: "rain",
        })),
    };

    const INSETS = { top: 40, bottom: 32, start: 48, end: 16 };

    const BY_WEEK: ChartTableSort = { direction: "ascending" };
    const WETTEST_ON_THE_COAST: ChartTableSort = {
        seriesId: "coast",
        direction: "descending",
    };

    const data = demo.stations();
    let sort = $state<ChartTableSort>(BY_WEEK);
</script>

<Chart.Root document={DOCUMENT} {data} insets={INSETS} class={styles.root}>
    <div data-testid="chart" class={styles.frame}>
        <Chart.Plot
            aria-label="Weekly rainfall at the Coast, Valley and Peak stations, January to June 2025"
            aria-roledescription="line chart"
            class={styles.plot}
        >
            <Chart.Gridlines axisId="rain" lineClass={styles.gridline} />
            <Chart.Series itemClass={styles.series}>
                {#snippet children()}
                    <StationSeries />
                {/snippet}
            </Chart.Series>
            <Chart.Axis axisId="week">
                <Chart.AxisTicks>
                    {#snippet children(tick, axis)}
                        <Chart.AxisTick {tick}>
                            <line y2={5} class={styles.tickMark} />
                            <text y={20} text-anchor="middle" class={styles.tickLabel}>
                                {format.tick(tick.value, axis.interval)}
                            </text>
                        </Chart.AxisTick>
                    {/snippet}
                </Chart.AxisTicks>
            </Chart.Axis>
            <Chart.Axis axisId="rain">
                <Chart.AxisTicks>
                    {#snippet children(tick)}
                        <Chart.AxisTick {tick}>
                            <text x={-8} dy="0.32em" text-anchor="end" class={styles.tickLabel}>
                                {format.number(tick.value)}
                            </text>
                        </Chart.AxisTick>
                    {/snippet}
                </Chart.AxisTicks>
            </Chart.Axis>
            <Chart.FocusIndicator r={7} class={styles.focusIndicator} />
        </Chart.Plot>
        <Chart.Legend role="group" aria-label="Stations" class={styles.legend}>
            {#snippet children(series)}
                <Chart.LegendItem seriesId={series.id} class={styles.legendItem}>
                    <span aria-hidden="true" class={styles.swatch(series.id)}></span>
                    {nameOf(series.id)}
                </Chart.LegendItem>
            {/snippet}
        </Chart.Legend>
    </div>
    <div class={styles.bar}>
        <Clickable.Button variant="outline" size="sm" onclick={() => (sort = WETTEST_ON_THE_COAST)}>
            Wettest weeks on the coast
        </Clickable.Button>
        <Clickable.Button variant="outline" size="sm" onclick={() => (sort = BY_WEEK)}>
            In date order
        </Clickable.Button>
    </div>
    <Chart.DataTable
        bind:sort
        seriesIds={STATION_IDS}
        rowHeight={28}
        caption="Rainfall per week at three stations, January to June 2025, in millimetres"
        data-testid="data-table"
        class={styles.table}
    >
        {#snippet header()}
            <Chart.DataTableHeader>
                <Chart.DataTableSort class={styles.sort}>
                    Week of
                    <SortArrow />
                </Chart.DataTableSort>
            </Chart.DataTableHeader>
            {#each STATION_IDS as id (id)}
                <Chart.DataTableHeader seriesId={id} class={styles.numericHeader}>
                    <Chart.DataTableSort class={styles.sort}>
                        {nameOf(id)}
                        <SortArrow />
                    </Chart.DataTableSort>
                </Chart.DataTableHeader>
            {/each}
        {/snippet}
        <!--
            A row is one week: its header, then each station's reading. A station with no point
            that week has no `index`; a lost reading is a point whose value is not a number. The
            two are told apart in words, not left as two kinds of blank.
        -->
        {#snippet children(row)}
            <th scope="row" class={styles.rowHeader}>{format.day(row.key)}</th>
            {#each row.cells as cell (cell.seriesId)}
                <td class={styles.numericCell}>
                    {#if cell.index === undefined}
                        <span class={styles.missing}>no report</span>
                    {:else if Number.isNaN(cell.value)}
                        <span class={styles.missing}>lost</span>
                    {:else}
                        {format.number(cell.value)}
                    {/if}
                </td>
            {/each}
        {/snippet}
    </Chart.DataTable>
</Chart.Root>
