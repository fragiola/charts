<!--
    Type fixture (checked by svelte-check, never run): `typedChart<Types>()` types every part's
    `seriesId` and `axisId`, the root's bindings and callbacks and the snippets' arguments in a
    template; the runes and the chart ref are typed by the registry. Markup carries no
    `@ts-expect-error`: what must not compile is in errors.ts.
-->
<script lang="ts">
    import { type CanvasPainter, ChartCanvas } from "../../src/canvas.js";
    import { ChartAxisTickLabels, chartFormat } from "../../src/format.js";
    import {
        type ChartDocument,
        type ChartTableSort,
        type ChartState,
        type ChartTypes,
        type CommandEvent,
        createChartData,
        createChartModel,
        type PointRef,
        typedChart,
        useChartRef,
        useChartSelector,
    } from "../../src/index.js";

    interface Types extends ChartTypes {
        seriesId: "revenue" | "cost";
        axisId: "time" | "amount";
    }

    const DOCUMENT: ChartDocument<Types> = {
        version: 1,
        axes: [
            { id: "time", dimension: "x", scale: "time" },
            { id: "amount", dimension: "y", scale: "linear" },
        ],
        series: [
            { id: "revenue", kind: "line", xAxisId: "time", yAxisId: "amount" },
        ],
    };

    const Chart = typedChart<Types>();
    const data = createChartData<Types>();
    const model = createChartModel<Types>(DOCUMENT);
    const chart = useChartRef<Types>();
    const zoomed = useChartSelector(
        (state: ChartState<Types>) => Object.keys(state.viewport).length > 0,
        { chart },
    );
    const flag: boolean | undefined = zoomed.current;
    void flag;
    let hidden: readonly ("revenue" | "cost")[] = $state([]);
    let selection: readonly PointRef<Types>[] = $state([]);
    let sort: ChartTableSort<Types> | undefined = $state();
    let painter: CanvasPainter | null = $state(null);
    const format = chartFormat({ locale: "en" });

    function onSelection(
        next: readonly PointRef<Types>[],
        event: CommandEvent<Types>,
    ) {
        const id: "revenue" | "cost" | undefined = next[0]?.seriesId;
        void id;
        void event.command;
    }
</script>

<Chart.Root
    {model}
    {data}
    chartRef={chart}
    zoomAxisId="time"
    brushAxisIds={["time", "amount"]}
    bind:hiddenSeries={hidden}
    bind:selection
    onselectionchange={onSelection}
    onissues={(issues) => void issues.length}
    {format}
>
    <ChartCanvas kind="scatter" bind:painter />
    <Chart.Plot aria-label="Revenue">
        <Chart.Gridlines axisId="amount" />
        <Chart.Series>
            {#snippet children(series)}
                {@const id: "revenue" | "cost" = series.seriesId}
                {id}
                <Chart.Line {series}>
                    {#snippet render({ props, state })}
                        <path {...props} data-own={state.seriesId}></path>
                    {/snippet}
                </Chart.Line>
                <Chart.Points {series}>
                    {#snippet children(point)}
                        <Chart.Point {point} />
                    {/snippet}
                </Chart.Points>
            {/snippet}
        </Chart.Series>
        <Chart.Axis axisId="amount">
            <ChartAxisTickLabels locale="en" notation="compact" />
        </Chart.Axis>
        <Chart.Axis axisId="time">
            <Chart.AxisLine />
            <Chart.AxisTicks>
                {#snippet children(tick, axis)}
                    <Chart.AxisTick {tick}>
                        <Chart.AxisTickMark length={4} />
                        <Chart.AxisTickLabel lines={[String(tick.value)]} />
                    </Chart.AxisTick>
                    {@const axisId: "time" | "amount" = axis.axisId}
                    {axisId}
                {/snippet}
            </Chart.AxisTicks>
        </Chart.Axis>
        <Chart.Crosshair scope="axis">
            {#snippet children(state)}
                <Chart.CrosshairLine axisId="time" />
                {#each state.points as point (point.seriesId)}
                    <Chart.CrosshairMarker {point} />
                {/each}
            {/snippet}
        </Chart.Crosshair>
        <Chart.Brush focusable valueText={(state) => String(state.brushing)} />
        <Chart.BrushHandle edge="start" axisId="time" />
        <Chart.FocusIndicator class={(state) => `ring-${state.level}`} />
    </Chart.Plot>
    <Chart.Tooltip>
        {#snippet children(target)}
            {@const id: "revenue" | "cost" = target.seriesId}
            {id}
        {/snippet}
    </Chart.Tooltip>
    <!-- an HTML part's `render` snippet may render another tag than the part's own -->
    <Chart.Tooltip>
        {#snippet render({ props, children })}
            <aside {...props}>{@render children()}</aside>
        {/snippet}
    </Chart.Tooltip>
    <Chart.Legend>
        {#snippet children(series)}
            <Chart.LegendItem seriesId={series.id}>{series.id}</Chart.LegendItem>
        {/snippet}
    </Chart.Legend>
    <Chart.Empty>No data</Chart.Empty>
    <Chart.LiveRegion format={(announcement) => announcement.kind} />
    <Chart.DataTable
        rowHeight={24}
        seriesIds={["revenue"]}
        bind:sort
        onsortchange={(next) => {
            const id: "revenue" | "cost" | undefined = next.seriesId;
            void id;
        }}
    >
        {#snippet header()}
            <Chart.DataTableHeader>
                <Chart.DataTableSort>Time</Chart.DataTableSort>
            </Chart.DataTableHeader>
            <Chart.DataTableHeader seriesId="revenue">Revenue</Chart.DataTableHeader>
        {/snippet}
        {#snippet children(row)}
            {@const id: "revenue" | "cost" | undefined = row.cells[0]?.seriesId}
            <th scope="row">{row.key}</th>
            <td>{id}</td>
        {/snippet}
    </Chart.DataTable>
</Chart.Root>
<p>{sort?.direction} {painter ? "painted" : ""}</p>
<button type="button" disabled={!zoomed.current} onclick={() => chart.current?.model.run("viewport.reset", {})}>
    Reset
</button>
