// Q5: three charts over one time axis, one random walk each (the 1 M-point walks), sharing the
// zoom and the crosshair by value: the charts have different widths and insets, so nothing is
// shared but the time. The zoom is synced through the model API: each chart's commits are
// re-run on the others with `run`, transient steps staying transient and tagged so they are not
// echoed back. The crosshair is synced through the engine: each chart's hover is read as values
// (`get("hover-values")`) and run on the others (`hover-at-value`). Both are `subscribe` + `run`:
// the library owns no group. The other way for the zoom, a shared controlled viewport
// (`viewport` + `onViewportChange` on each root), is one toggle away: it works, but re-renders
// the three roots per step and the copies arrive as final commits (docs/reports/model-api.md).
import {
    Chart,
    type ChartAxisState,
    type ChartDocument,
    type ChartEngine,
    type ChartModel,
    createChartModel,
    dataExtentOf,
    type Tick,
    useChart,
    type Viewport,
} from "@fragiola/charts-react";
import { useEffect, useRef, useState } from "react";
import { dataset } from "../../kit/dataset/dataset.ts";
import { format } from "../../kit/format/format.ts";
import { FrameProbe } from "../../kit/frame-probe.tsx";

const IDS = dataset.walkIds;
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
/** Each chart its own layout: the sync is by value, never by pixel. */
const LAYOUTS = [
    { insets: { top: 12, bottom: 28, start: 56, end: 16 }, width: "w-full" },
    { insets: { top: 12, bottom: 28, start: 96, end: 40 }, width: "w-full" },
    { insets: { top: 12, bottom: 28, start: 56, end: 16 }, width: "w-2/3" },
] as const;

const documentOf = (seriesId: string): ChartDocument => ({
    version: 1,
    axes: [
        { id: "time", dimension: "x", scale: "time", timeZone: "UTC" },
        { id: "value", dimension: "y", scale: "linear", nice: true },
    ],
    series: [{ id: seriesId, kind: "line", xAxisId: "time", yAxisId: "value" }],
});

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
const drawLine = () => <Chart.Line className="stroke-current stroke-[1.25]" />;

/** Copies one model's viewport commits to the others; returns the cleanup. */
function syncViewports(models: readonly ChartModel[]): () => void {
    const stops = models.map((model, from) =>
        model.subscribe((event) => {
            if (event.meta.sync !== undefined) return;
            if (event.before.viewport === event.after.viewport) return;
            const domain = event.after.viewport.time;
            const options = {
                transient: event.transient,
                meta: { sync: from },
            };
            models.forEach((other, to) => {
                if (to === from) return;
                if (domain) {
                    other.run(
                        "viewport.zoom",
                        { axisId: "time", domain },
                        options,
                    );
                } else {
                    other.run("viewport.reset", { axisId: "time" }, options);
                }
            });
        }),
    );
    return () => {
        for (const stop of stops) stop();
    };
}

/**
 * Copies the hover between engines by value: the time under one chart's pointer is hovered on
 * the others, wherever that time is in each of them (outside its plot: no crosshair there).
 */
function syncHover(engines: readonly ChartEngine[]): () => void {
    let forwarding = false;
    const stops = engines.map((engine) =>
        engine.subscribe((change) => {
            if (change !== "hover" || forwarding) return;
            const time = engine.get("hover-values")?.time;
            forwarding = true;
            for (const other of engines) {
                if (other === engine) continue;
                if (time === undefined) other.run("clear-hover");
                else other.run("hover-at-value", { values: { time } });
            }
            forwarding = false;
        }),
    );
    return () => {
        for (const stop of stops) stop();
    };
}

/** Hands a chart's engine to the page, and counts its viewport commits into the DOM. */
function Wiring(props: {
    index: number;
    engines: React.RefObject<(ChartEngine | null)[]>;
    onReady: () => void;
}) {
    const { engine, model } = useChart();
    const counter = useRef<HTMLSpanElement>(null);
    const { index, engines, onReady } = props;
    useEffect(() => {
        engines.current[index] = engine;
        onReady();
        let transient = 0;
        let final = 0;
        // the hovered point's time and the crosshair's pixel, for the tests: the same time on
        // every chart, at a different pixel on each
        const stopHover = engine.subscribe((change) => {
            if (change !== "hover" || !counter.current) return;
            const target = engine.get("hover")?.target;
            counter.current.dataset.hoverTime =
                target === undefined || target === null ? "" : String(target.x);
            counter.current.dataset.hoverPixel =
                target === undefined || target === null
                    ? ""
                    : String(Math.round(target.px));
        });
        const stop = model.subscribe((event) => {
            if (event.before.viewport === event.after.viewport) return;
            if (event.transient) transient += 1;
            else final += 1;
            if (counter.current) {
                counter.current.dataset.transient = String(transient);
                counter.current.dataset.final = String(final);
                counter.current.dataset.domain = (
                    event.after.viewport.time ?? []
                ).join();
            }
        });
        return () => {
            stop();
            stopHover();
            engines.current[index] = null;
        };
    }, [engine, model, index, engines, onReady]);
    return (
        <span
            ref={counter}
            data-testid={`commits-${index}`}
            data-transient="0"
            data-final="0"
            data-domain=""
            data-hover-time=""
            data-hover-pixel=""
            hidden
        />
    );
}

/** The documents this scenario mounts (tests/playground-documents.test.ts validates them). */
export const DOCUMENTS: readonly ChartDocument[] = IDS.map(documentOf);

export default function SyncedCharts() {
    const data = dataset.walks();
    const [models] = useState(() =>
        IDS.map((id) =>
            createChartModel(documentOf(id), { extentOf: dataExtentOf(data) }),
        ),
    );
    const [mode, setMode] = useState<"subscribe" | "controlled">("subscribe");
    const [viewport, setViewport] = useState<Viewport>({});
    const engines = useRef<(ChartEngine | null)[]>([]);
    const [ready, setReady] = useState(0);
    const onReady = useState(() => () => setReady((count) => count + 1))[0];

    useEffect(
        () => (mode === "subscribe" ? syncViewports(models) : undefined),
        [mode, models],
    );
    useEffect(() => {
        const all = engines.current.filter(
            (engine): engine is ChartEngine => engine !== null,
        );
        return all.length === IDS.length && ready > 0
            ? syncHover(all)
            : undefined;
    }, [ready]);

    return (
        <div className="flex flex-col gap-3">
            <div className="flex items-center gap-3 text-sm">
                <p className="text-muted">
                    Zoom or pan any chart: the others follow. The crosshair is
                    shared by time: the charts have different widths and
                    margins.
                </p>
                <label className="ms-auto flex items-center gap-2">
                    Sync through
                    <select
                        data-testid="sync-mode"
                        value={mode}
                        onChange={(event) =>
                            setMode(event.target.value as typeof mode)
                        }
                        className="rounded border border-line bg-base"
                    >
                        <option value="subscribe">subscribe and run</option>
                        <option value="controlled">
                            a shared viewport prop
                        </option>
                    </select>
                </label>
            </div>
            {IDS.map((id, index) => (
                <Chart.Root
                    key={id}
                    model={models[index]}
                    data={data}
                    insets={LAYOUTS[index]?.insets}
                    data-testid={`chart-${index}`}
                    viewport={mode === "controlled" ? viewport : undefined}
                    onViewportChange={
                        mode === "controlled" ? setViewport : undefined
                    }
                    className={`h-[180px] ${LAYOUTS[index]?.width ?? "w-full"} select-none rounded-lg border border-line bg-base`}
                >
                    <Chart.Plot
                        aria-label={`${NAMES[id]}, one value a minute`}
                        aria-roledescription="line chart"
                        className="cursor-crosshair outline-none data-focus-visible:outline-2 data-focus-visible:outline-ring data-panning:cursor-grabbing"
                    >
                        <Chart.Gridlines
                            axisId="value"
                            lineClassName="stroke-line"
                        />
                        <Chart.Series itemClassName={COLORS[id]}>
                            {drawLine}
                        </Chart.Series>
                        <Chart.Axis axisId="time">
                            <Chart.AxisTicks>{timeTick}</Chart.AxisTicks>
                        </Chart.Axis>
                        <Chart.Axis axisId="value">
                            <Chart.AxisTicks>{valueTick}</Chart.AxisTicks>
                        </Chart.Axis>
                        <Chart.Crosshair>
                            <Chart.CrosshairLine className="stroke-muted [stroke-dasharray:3_3]" />
                            <Chart.CrosshairMarker className="fill-base stroke-contrast stroke-2" />
                        </Chart.Crosshair>
                    </Chart.Plot>
                    <span className="absolute end-3 top-1 text-xs text-muted">
                        {NAMES[id]}
                    </span>
                    <Wiring index={index} engines={engines} onReady={onReady} />
                    {index === 0 ? <FrameProbe /> : null}
                </Chart.Root>
            ))}
        </div>
    );
}
