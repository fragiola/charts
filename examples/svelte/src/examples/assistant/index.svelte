<script lang="ts">
    import { Chart, type ChartDocument, useChartRef } from "@fragiola/charts-svelte";
    import { Clickable } from "#/components/atoms/clickable";
    import { CITY_IDS, demo } from "../_kit/data";
    import { format } from "../_kit/format";
    import { answer, type Exchange, keepOneVisible, REQUESTS } from "./assistant";
    import { styles } from "./styles";
    import Transcript from "./transcript.svelte";

    // An assistant driving the chart by JSON. There is no network and no API key here: the
    // "assistant" is a script (`assistant.ts`) that answers each request with the tool calls a
    // model would write, mistakes included. Everything else is real. The tools are the model's
    // own catalogue (`model.get("commands")`: names, descriptions, JSON Schemas); each call goes
    // through `model.dispatch` as untrusted JSON; a call that is malformed, unknown or not allowed
    // comes back as an error with a code and a path, never a throw, and the script's next call is
    // its correction. A middleware is the permission boundary: this app never lets the last
    // visible city be hidden, whoever asks.

    const NAMES: Record<string, string> = { lisbon: "Lisbon", porto: "Porto" };

    const DOCUMENT: ChartDocument = {
        version: 1,
        axes: [
            { id: "day", dimension: "x", scale: "time", timeZone: "UTC" },
            { id: "temperature", dimension: "y", scale: "linear", nice: true },
        ],
        series: CITY_IDS.map((id) => ({
            id,
            kind: "line" as const,
            xAxisId: "day",
            yAxisId: "temperature",
        })),
    };

    const INSETS = { top: 40, bottom: 32, start: 48, end: 16 };

    const data = demo.temperatures();
    const chart = useChartRef();
    let exchanges = $state.raw<readonly Exchange[]>([]);

    // the app's rule, on every command whoever runs it: the returned function removes it
    $effect(() => chart.current?.model.use(keepOneVisible));

    const ask = (request: (typeof REQUESTS)[number]) => {
        const model = chart.current?.model;
        if (!model) return;
        const exchange = answer(model, data, request);
        exchanges = [{ ...exchange, id: (exchanges[0]?.id ?? 0) + 1 }, ...exchanges];
    };
</script>

<div class={styles.layout}>
    <Chart.Root
        document={DOCUMENT}
        {data}
        insets={INSETS}
        chartRef={chart}
        data-testid="chart"
        class={styles.root}
    >
        <Chart.Plot
            aria-label="Daily mean temperature, Lisbon and Porto, 2025"
            aria-roledescription="line chart"
            class={styles.plot}
        >
            <Chart.Gridlines axisId="temperature" lineClass={styles.gridline} />
            <Chart.Series>
                {#snippet children()}
                    <Chart.Line>
                        {#snippet render({ props, state })}
                            <path {...props} class={[styles.series(state), styles.line]} />
                        {/snippet}
                    </Chart.Line>
                {/snippet}
            </Chart.Series>
            <Chart.Brush class={styles.brush} />
            <Chart.Axis axisId="day">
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
            <Chart.Axis axisId="temperature">
                <Chart.AxisTicks>
                    {#snippet children(tick)}
                        <Chart.AxisTick {tick}>
                            <text x={-8} dy="0.32em" text-anchor="end" class={styles.tickLabel}>
                                {format.number(tick.value)}°
                            </text>
                        </Chart.AxisTick>
                    {/snippet}
                </Chart.AxisTicks>
            </Chart.Axis>
            <Chart.SelectedPoints>
                {#snippet children(point)}
                    <Chart.Point {point} class={styles.selectedPoint(point.seriesId)} />
                {/snippet}
            </Chart.SelectedPoints>
            <Chart.Crosshair>
                {#snippet children(crosshair)}
                    <Chart.CrosshairLine class={styles.crosshairLine} />
                    <Chart.CrosshairMarker class={styles.crosshairMarker(crosshair)} />
                {/snippet}
            </Chart.Crosshair>
            <Chart.FocusIndicator r={6} class={styles.focusIndicator} />
        </Chart.Plot>
        <Chart.Tooltip data-testid="tooltip" offset={12} class={styles.tooltip}>
            {#snippet children(target)}
                <span class={styles.tooltipSeries(target.seriesId)}>{NAMES[target.seriesId]}</span>
                <span class={styles.tooltipDay}>{format.day(target.x)}</span>
                <span class={styles.tooltipValue}>{format.number(target.y)} °C</span>
            {/snippet}
        </Chart.Tooltip>
        <Chart.Legend role="group" aria-label="Cities" class={styles.legend}>
            {#snippet children(series)}
                <Chart.LegendItem seriesId={series.id} class={styles.legendItem}>
                    <span aria-hidden="true" class={styles.swatch(series.id)}></span>
                    {NAMES[series.id]}
                </Chart.LegendItem>
            {/snippet}
        </Chart.Legend>
    </Chart.Root>
    <div class={styles.panel}>
        <fieldset class={styles.requests}>
            <legend class={styles.requestsTitle}>
                Ask the assistant{chart.current
                    ? ` (it has ${chart.current.model.get("commands").length} tools, from the model's catalogue)`
                    : ""}
            </legend>
            {#each REQUESTS as request (request.prompt)}
                <Clickable.Button variant="outline" size="sm" onclick={() => ask(request)}>
                    {request.prompt}
                </Clickable.Button>
            {/each}
        </fieldset>
        <Transcript {exchanges} />
    </div>
</div>
