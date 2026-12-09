"use client";

import {
    Chart,
    type ChartAxisState,
    type ChartDocument,
    type ChartPointDatum,
    type HoverTarget,
    type SeriesDescriptor,
    type Tick,
    useChartRef,
} from "@fragiola/charts-react";
import {
    type KeyboardEvent,
    useEffect,
    useState,
    useSyncExternalStore,
} from "react";
import { Clickable } from "#/components/atoms/clickable";
import { CITY_IDS, demo } from "../_kit/data";
import { format } from "../_kit/format";
import { createUndo, type Undo, type UndoSnapshot } from "../_kit/undo";
import { styles } from "./styles";

// Undo and redo, as app code. The viewport, the brush and the selection are model state, and
// every change to them is a commit the model tells its listeners about: `_kit/undo.ts` keeps the
// state before each one and goes back with the library's `restoreCommands`. What counts as a
// step is this app's policy (a whole gesture is one step; a hover or a hidden series is none),
// which is why undo is a file you copy and not a feature of the package. Zoom, pan, brush
// (Shift + drag) and click points, then undo with the buttons, or with Ctrl+Z and Ctrl+Shift+Z
// while the chart has the focus.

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

const drawLine = () => <Chart.Line className={styles.line} />;

const dayTick = (tick: Tick, axis: ChartAxisState) => (
    <Chart.AxisTick tick={tick}>
        <line y2={5} className={styles.tickMark} />
        <text y={20} textAnchor="middle" className={styles.tickLabel}>
            {format.tick(tick.value, axis.interval)}
        </text>
    </Chart.AxisTick>
);

const temperatureTick = (tick: Tick) => (
    <Chart.AxisTick tick={tick}>
        <text x={-8} dy="0.32em" textAnchor="end" className={styles.tickLabel}>
            {format.number(tick.value)}°
        </text>
    </Chart.AxisTick>
);

const selectedPoint = (point: ChartPointDatum) => (
    <Chart.Point
        point={point}
        className={styles.selectedPoint(point.seriesId)}
    />
);

const tooltipContent = (target: HoverTarget) => (
    <>
        <span className={styles.tooltipSeries(target.seriesId)}>
            {NAMES[target.seriesId]}
        </span>
        <span className={styles.tooltipDay}>{format.day(target.x)}</span>
        <span className={styles.tooltipValue}>
            {format.number(target.y)} °C
        </span>
    </>
);

const legendItem = (series: SeriesDescriptor) => (
    <Chart.LegendItem seriesId={series.id} className={styles.legendItem}>
        <span aria-hidden="true" className={styles.swatch(series.id)} />
        {NAMES[series.id]}
    </Chart.LegendItem>
);

const NO_HISTORY: UndoSnapshot = { canUndo: false, canRedo: false, steps: 0 };
const noHistory = () => NO_HISTORY;
const noSubscription = () => () => {};

export default function UndoRedo() {
    const [data] = useState(demo.temperatures);
    // the chart's model, for what lives outside its root: the toolbar and the history
    const chart = useChartRef();
    const model = chart.current?.model;
    const [undo, setUndo] = useState<Undo | null>(null);
    useEffect(() => {
        if (!model) return;
        const created = createUndo(model);
        setUndo(created);
        return () => {
            created.destroy();
            setUndo(null);
        };
    }, [model]);
    const history = useSyncExternalStore(
        undo?.subscribe ?? noSubscription,
        undo?.getSnapshot ?? noHistory,
    );

    /** Ctrl or Command + Z undoes, with Shift it redoes: on the chart, where the focus is. */
    const onKeyDown = (event: KeyboardEvent) => {
        if (!(event.ctrlKey || event.metaKey)) return;
        if (event.key.toLowerCase() !== "z") return;
        event.preventDefault();
        if (event.shiftKey) undo?.redo();
        else undo?.undo();
    };

    return (
        <div className={styles.layout}>
            <div className={styles.bar}>
                <Clickable.Button
                    variant="outline"
                    size="sm"
                    disabled={!history.canUndo}
                    onClick={() => undo?.undo()}
                >
                    Undo
                </Clickable.Button>
                <Clickable.Button
                    variant="outline"
                    size="sm"
                    disabled={!history.canRedo}
                    onClick={() => undo?.redo()}
                >
                    Redo
                </Clickable.Button>
                <output data-testid="steps" className={styles.steps}>
                    {history.steps} {history.steps === 1 ? "step" : "steps"} to
                    undo
                </output>
            </div>
            <Chart.Root
                document={DOCUMENT}
                data={data}
                insets={INSETS}
                chartRef={chart}
                onKeyDown={onKeyDown}
                data-testid="chart"
                className={styles.root}
            >
                <Chart.Plot
                    aria-label="Daily mean temperature, Lisbon and Porto, 2025"
                    aria-roledescription="line chart"
                    className={styles.plot}
                >
                    <Chart.Gridlines
                        axisId="temperature"
                        lineClassName={styles.gridline}
                    />
                    <Chart.Series itemClassName={styles.series}>
                        {drawLine}
                    </Chart.Series>
                    <Chart.Brush className={styles.brush} />
                    <Chart.Axis axisId="day">
                        <Chart.AxisTicks>{dayTick}</Chart.AxisTicks>
                    </Chart.Axis>
                    <Chart.Axis axisId="temperature">
                        <Chart.AxisTicks>{temperatureTick}</Chart.AxisTicks>
                    </Chart.Axis>
                    <Chart.SelectedPoints>{selectedPoint}</Chart.SelectedPoints>
                    <Chart.Crosshair>
                        <Chart.CrosshairLine className={styles.crosshairLine} />
                        <Chart.CrosshairMarker
                            className={styles.crosshairMarker}
                        />
                    </Chart.Crosshair>
                    <Chart.FocusIndicator
                        r={6}
                        className={styles.focusIndicator}
                    />
                </Chart.Plot>
                <Chart.Tooltip
                    data-testid="tooltip"
                    offset={12}
                    className={styles.tooltip}
                >
                    {tooltipContent}
                </Chart.Tooltip>
                <Chart.Legend
                    role="group"
                    aria-label="Cities"
                    className={styles.legend}
                >
                    {legendItem}
                </Chart.Legend>
            </Chart.Root>
        </div>
    );
}
