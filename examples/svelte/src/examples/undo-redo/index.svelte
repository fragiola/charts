<script lang="ts">
    import { Chart, type ChartDocument, useChartRef } from "@fragiola/charts-svelte";
    import { Clickable } from "#/components/atoms/clickable";
    import { CITY_IDS, demo } from "../_kit/data";
    import { format } from "../_kit/format";
    import { createUndo, type Undo, type UndoSnapshot } from "../_kit/undo";
    import { styles } from "./styles";

    // Undo and redo, as app code. The viewport, the brush and the selection are model state, and
    // every change to them is a commit the model tells its listeners about: `_kit/undo.ts` keeps
    // the state before each one and goes back with the library's `restoreCommands`. What counts
    // as a step is this app's policy (a whole gesture is one step; a hover or a hidden series is
    // none), which is why undo is a file you copy and not a feature of the package. Zoom, pan,
    // brush (Shift + drag) and click points, then undo with the buttons, or with Ctrl+Z and
    // Ctrl+Shift+Z while the chart has the focus.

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

    const NO_HISTORY: UndoSnapshot = { canUndo: false, canRedo: false, steps: 0 };

    const data = demo.temperatures();
    // the chart's model, for what lives outside its root: the toolbar and the history
    const chart = useChartRef();
    let undo = $state.raw<Undo | null>(null);
    let history = $state.raw<UndoSnapshot>(NO_HISTORY);

    // one history per model: made when the chart has one, destroyed with it
    $effect(() => {
        const model = chart.current?.model;
        if (!model) return;
        const created = createUndo(model);
        undo = created;
        history = created.getSnapshot();
        const stop = created.subscribe(() => {
            history = created.getSnapshot();
        });
        return () => {
            stop();
            created.destroy();
            undo = null;
            history = NO_HISTORY;
        };
    });

    /** Ctrl or Command + Z undoes, with Shift it redoes: on the chart, where the focus is. */
    const onkeydown = (event: KeyboardEvent) => {
        if (!(event.ctrlKey || event.metaKey)) return;
        if (event.key.toLowerCase() !== "z") return;
        event.preventDefault();
        if (event.shiftKey) undo?.redo();
        else undo?.undo();
    };
</script>

<div class={styles.layout}>
    <div class={styles.bar}>
        <Clickable.Button
            variant="outline"
            size="sm"
            disabled={!history.canUndo}
            onclick={() => undo?.undo()}
        >
            Undo
        </Clickable.Button>
        <Clickable.Button
            variant="outline"
            size="sm"
            disabled={!history.canRedo}
            onclick={() => undo?.redo()}
        >
            Redo
        </Clickable.Button>
        <output data-testid="steps" class={styles.steps}>
            {history.steps} {history.steps === 1 ? "step" : "steps"} to undo
        </output>
    </div>
    <Chart.Root
        document={DOCUMENT}
        {data}
        insets={INSETS}
        chartRef={chart}
        data-testid="chart"
        class={styles.root}
        {onkeydown}
    >
        <Chart.Plot
            aria-label="Daily mean temperature, Lisbon and Porto, 2025"
            aria-roledescription="line chart"
            class={styles.plot}
        >
            <Chart.Gridlines axisId="temperature" lineClass={styles.gridline} />
            <!-- each series' `g` takes its colour from its state (`itemClass`) -->
            <Chart.Series itemClass={styles.series}>
                <Chart.Line class={styles.line} />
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
</div>
