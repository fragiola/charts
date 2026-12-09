// The Q1 chart: 3 series × 1 M points on a time axis, wheel zoom, drag pan, crosshair and tooltip,
// every part styled with Tailwind classes and `data-*` (docs/plan.md, "Scenarios"). Shared by
// `line-1m` (lines) and `line-1m-area` (areas). With `?renderer=canvas|webgl|worker` the series
// are drawn by that painter instead of in SVG (the perf harness' `gpu-marks`); the axes, the
// crosshair, the tooltip and the keyboard stay the DOM's.
import {
    Chart,
    type ChartAxisState,
    type ChartDocument,
    type ChartSeriesState,
    type HoverTarget,
    type SeriesDescriptor,
    type Tick,
} from "@fragiola/charts-react";
import { ChartCanvas } from "@fragiola/charts-react/canvas";
import { ChartWebgl } from "@fragiola/charts-react/webgl";
import { ChartWorkerCanvas } from "@fragiola/charts-react/worker";
import { useMemo, useRef } from "react";
import { announce } from "../../kit/announce/announce.ts";
import { DataTablePanel } from "../../kit/data-table-panel.tsx";
import { dataset } from "../../kit/dataset/dataset.ts";
import { format } from "../../kit/format/format.ts";
import { FrameProbe } from "../../kit/frame-probe.tsx";
import type { ProbedPainter } from "../../kit/probe.ts";

const NAMES: Record<string, string> = {
    "walk-1": "Alpha",
    "walk-2": "Beta",
    "walk-3": "Gamma",
};

const COLORS: Record<string, string> = {
    "walk-1": "text-series-1",
    "walk-2": "text-series-2",
    "walk-3": "text-series-3",
};

/** The painters' tokens: the SVG parts' colours, width and fill. */
const PAINTER_TOKENS = [
    "[--charts-series-walk-1-color:var(--palette-series-1)]",
    "[--charts-series-walk-2-color:var(--palette-series-2)]",
    "[--charts-series-walk-3-color:var(--palette-series-3)]",
    "[--charts-line-width:1.25]",
    "[--charts-area-opacity:0.12]",
].join(" ");

type Renderer = "svg" | "canvas" | "webgl" | "worker";

/** The worker of the worker painter, started by the app (the library never starts one). */
const startWorker = () =>
    new Worker(new URL("../../kit/paint-worker.ts", import.meta.url), {
        type: "module",
    });

const nameOf = (seriesId: string) => NAMES[seriesId] ?? seriesId;

const formatAnnouncement = announce.formatter({
    seriesName: nameOf,
    x: format.instant,
    y: format.number,
});

const INSETS = { top: 40, bottom: 28, start: 56, end: 16 };

/** The document of the three walks, drawn as lines or as areas. */
export function chartDocument(kind: "line" | "area"): ChartDocument {
    return {
        version: 1,
        axes: [
            { id: "time", dimension: "x", scale: "time", timeZone: "UTC" },
            { id: "value", dimension: "y", scale: "linear", nice: true },
        ],
        series: dataset.walkIds.map((id) => ({
            id,
            kind,
            xAxisId: "time",
            yAxisId: "value",
        })),
    };
}

// Stable module-level functions: a collection part re-calls them only for what changed.
const seriesColor = (state: ChartSeriesState) => COLORS[state.seriesId];
const drawLine = () => (
    <Chart.Line className="fill-none stroke-current stroke-[1.25]" />
);
const drawArea = () => (
    <>
        <Chart.Area className="fill-current [fill-opacity:0.12]" />
        <Chart.Line className="fill-none stroke-current stroke-[1.25]" />
    </>
);

const timeTick = (tick: Tick, axis: ChartAxisState) => (
    <Chart.AxisTick tick={tick}>
        <line y2={5} className="stroke-line" />
        <text y={18} textAnchor="middle" className="fill-muted text-[11px]">
            {format.tick(tick.value, axis.interval)}
        </text>
    </Chart.AxisTick>
);

const valueTick = (tick: Tick) => (
    <Chart.AxisTick tick={tick}>
        <text
            x={-8}
            dy="0.32em"
            textAnchor="end"
            className="fill-muted text-[11px]"
        >
            {format.compact(tick.value)}
        </text>
    </Chart.AxisTick>
);

const tooltipContent = (target: HoverTarget) => (
    <>
        <span className={`font-medium ${COLORS[target.seriesId]}`}>
            {NAMES[target.seriesId]}
        </span>
        <span className="text-muted">{format.instant(target.x)}</span>
        <span className="tabular-nums">{format.number(target.y)}</span>
    </>
);

const legendItem = (series: SeriesDescriptor) => (
    <Chart.LegendItem
        seriesId={series.id}
        className="flex items-center gap-1.5 rounded px-1.5 py-0.5 text-xs hover:bg-soft focus-visible:outline-2 focus-visible:outline-ring data-hidden:text-muted data-hidden:line-through"
    >
        <span
            aria-hidden
            className={`size-2.5 rounded-full bg-current ${COLORS[series.id]}`}
        />
        {NAMES[series.id]}
    </Chart.LegendItem>
);

export function LineChart1m(props: { kind: "line" | "area" }) {
    const data = dataset.walks();
    const document = useMemo(() => chartDocument(props.kind), [props.kind]);
    const asked = new URLSearchParams(window.location.search).get("renderer");
    const renderer: Renderer =
        asked === "canvas" || asked === "webgl" || asked === "worker"
            ? asked
            : "svg";
    const painter = useRef<ProbedPainter | null>(null);
    const keep = (value: ProbedPainter | null) => {
        painter.current = value;
    };
    return (
        <div className="flex flex-col gap-3">
            <p className="text-sm text-muted">
                {dataset.walkPoints.toLocaleString("en")} points × 3 series.
                Wheel to zoom, drag to pan, shift-drag to brush, double-click to
                reset. Tab to the chart for the keyboard.
            </p>
            <Chart.Root
                document={document}
                data={data}
                insets={INSETS}
                data-testid="chart"
                data-renderer={renderer}
                className="h-[420px] w-full select-none rounded-lg border border-line bg-base"
            >
                {renderer === "webgl" ? (
                    <ChartWebgl className={PAINTER_TOKENS} painterRef={keep} />
                ) : renderer === "worker" ? (
                    <ChartWorkerCanvas
                        className={PAINTER_TOKENS}
                        painterRef={keep}
                        worker={startWorker}
                    />
                ) : renderer === "canvas" ? (
                    <ChartCanvas className={PAINTER_TOKENS} painterRef={keep} />
                ) : null}
                <Chart.Plot
                    aria-label="Three random walks, one value a minute"
                    aria-roledescription="line chart"
                    className="cursor-crosshair outline-none data-focus-visible:outline-2 data-focus-visible:outline-ring data-panning:cursor-grabbing"
                >
                    <Chart.Gridlines
                        axisId="value"
                        lineClassName="stroke-line"
                    />
                    {renderer === "svg" ? (
                        <Chart.Series itemClassName={seriesColor}>
                            {props.kind === "line" ? drawLine : drawArea}
                        </Chart.Series>
                    ) : null}
                    <Chart.Brush className="fill-accent/10 stroke-accent" />
                    <Chart.Axis axisId="time">{timeTick}</Chart.Axis>
                    <Chart.Axis axisId="value">{valueTick}</Chart.Axis>
                    <Chart.Crosshair>
                        <Chart.CrosshairLine className="stroke-muted [stroke-dasharray:3_3]" />
                        <Chart.CrosshairMarker className="fill-base stroke-contrast stroke-2" />
                    </Chart.Crosshair>
                    <Chart.FocusIndicator className="fill-none stroke-contrast stroke-2" />
                </Chart.Plot>
                <Chart.Tooltip
                    data-testid="tooltip"
                    className={(state) =>
                        `flex min-w-36 flex-col gap-0.5 rounded-md border border-line bg-base px-2 py-1 text-xs shadow-md ${
                            state.side === "left"
                                ? "-translate-x-[calc(100%+12px)]"
                                : "translate-x-3"
                        } -translate-y-1/2`
                    }
                >
                    {tooltipContent}
                </Chart.Tooltip>
                <Chart.Legend className="absolute end-4 top-2 flex gap-1 rounded-md bg-base/80">
                    {legendItem}
                </Chart.Legend>
                <Chart.LiveRegion
                    className="sr-only"
                    format={formatAnnouncement}
                />
                <FrameProbe painter={painter} />
            </Chart.Root>
            <DataTablePanel
                data={data}
                seriesIds={dataset.walkIds}
                seriesName={nameOf}
                xLabel="Time"
                yLabel="Value"
                x={format.instant}
                y={format.number}
            />
        </div>
    );
}
