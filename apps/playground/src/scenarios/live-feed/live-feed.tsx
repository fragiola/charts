// A live feed on the append path: a million-point walk that grows by 100 points every 100 ms,
// in a store that keeps its last million (`maxLength`), so every tick also drops the 100 oldest.
// The app only appends: the store's columns, extent and indexes grow for the new points, the
// engine keeps the viewport at the data's end while it is pinned there (and where it is when
// scrolled back), moves the selection and the focused point with their data, and announces the
// new data as a record the app's formatter says (docs/decisions.md).
import {
    Chart,
    type ChartAxisState,
    type ChartDocument,
    type ChartModel,
    type ChartPointDatum,
    createChartData,
    createChartModel,
    dataExtentOf,
    type HoverTarget,
    type Tick,
    useChart,
} from "@fragiola/charts-react";
import { randomWalk } from "charts-datasets";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { announce } from "../../kit/announce/announce.ts";
import { format } from "../../kit/format/format.ts";
import { FrameProbe } from "../../kit/frame-probe.tsx";

const WINDOW = 1_000_000;
const TICK_MS = 100;
const PER_TICK = 100;
const MINUTE = 60_000;

const DOCUMENT: ChartDocument = {
    version: 1,
    axes: [
        { id: "time", dimension: "x", scale: "time", timeZone: "UTC" },
        { id: "value", dimension: "y", scale: "linear", nice: true },
    ],
    series: [{ id: "feed", kind: "line", xAxisId: "time", yAxisId: "value" }],
};

/** The feed: the walk so far, and the points that come next. */
function createFeed() {
    const [walk] = randomWalk({ points: WINDOW, series: 1, seed: 11 });
    const start = walk as { x: Float64Array; y: Float64Array };
    let lastX = start.x[WINDOW - 1] as number;
    let lastY = start.y[WINDOW - 1] as number;
    let seed = 17;
    const step = () => {
        // a small deterministic pseudo-random step (the walk's own generator is not exported)
        seed = (seed * 16807) % 2147483647;
        return (seed / 2147483647 - 0.5) * 2;
    };
    return {
        start,
        /** the next `count` points, a minute apart */
        next(count: number) {
            const x = new Float64Array(count);
            const y = new Float64Array(count);
            for (let i = 0; i < count; i++) {
                lastX += MINUTE;
                lastY += step();
                x[i] = lastX;
                y[i] = lastY;
            }
            return { x, y };
        },
    };
}

/** The app's sentences: the feed's new data is said as any other announcement. */
const formatAnnouncement = announce.formatter({
    seriesName: () => "Feed",
    x: format.instant,
    y: format.number,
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
const selectedPoint = (point: ChartPointDatum) => (
    <Chart.Point point={point} r={4} className="fill-current text-series-2" />
);
const tooltipContent = (target: HoverTarget) => (
    <>
        <span className="text-muted">{format.instant(target.x)}</span>
        <span className="tabular-nums">{format.number(target.y)}</span>
    </>
);

/** The cost of the data path, for the perf report: `data.append` and the view it invalidates. */
interface FeedStats {
    appendMs: number[];
    viewMs: number[];
    drops: number;
    ticks: number;
}
declare global {
    interface Window {
        __chartsFeed?: FeedStats;
    }
}

function ViewCost(props: { stats: FeedStats }) {
    const { engine } = useChart();
    useEffect(
        () =>
            engine.subscribe((change) => {
                if (change !== "view") return;
                // read on the next frame, once the parts have pulled the new view
                requestAnimationFrame(() => {
                    props.stats.viewMs.push(engine.get("view-stats").computeMs);
                });
            }),
        [engine, props.stats],
    );
    return null;
}

/**
 * Whether the time axis shows the data's end as it grows, and a way back to it: the model's
 * `axis-following` and `viewport.follow`.
 */
function FollowControl(props: { model: ChartModel }) {
    const { model } = props;
    const state = useSyncExternalStore(model.subscribe, () =>
        model.get("chart-state"),
    );
    const following = model.is("axis-following", { axisId: "time" });
    const domain = state.viewport.time;
    return (
        <>
            <span
                data-testid="feed-follow"
                data-following={following ? "" : undefined}
                data-start={domain?.[0]}
                data-end={domain?.[1]}
                className="tabular-nums text-muted data-following:text-contrast"
            >
                {following ? "Live" : "Scrolled back"}
            </span>
            <button
                type="button"
                data-testid="feed-live"
                disabled={following}
                onClick={() => model.run("viewport.follow", { axisId: "time" })}
                className="rounded border border-line px-2 py-1 hover:bg-soft disabled:opacity-50"
            >
                Go live
            </button>
        </>
    );
}

/** The documents this scenario mounts (tests/playground-documents.test.ts validates them). */
export const DOCUMENTS: readonly ChartDocument[] = [DOCUMENT];

export default function LiveFeed() {
    const [feed] = useState(createFeed);
    const [data] = useState(() => {
        const store = createChartData({ maxLength: WINDOW });
        store.set("feed", feed.start);
        return store;
    });
    const [model] = useState(() =>
        createChartModel(DOCUMENT, { extentOf: dataExtentOf(data) }),
    );
    const [running, setRunning] = useState(true);
    const status = useRef<HTMLSpanElement>(null);
    const [stats] = useState<FeedStats>(() => ({
        appendMs: [],
        viewMs: [],
        drops: 0,
        ticks: 0,
    }));
    useEffect(() => {
        window.__chartsFeed = stats;
    }, [stats]);

    useEffect(() => {
        if (!running) return;
        const timer = setInterval(() => {
            const more = feed.next(PER_TICK);
            const started = performance.now();
            const result = data.append("feed", more);
            stats.appendMs.push(performance.now() - started);
            stats.ticks += 1;
            if (result.ok && result.value.dropped > 0) stats.drops += 1;
            if (status.current) {
                status.current.dataset.ticks = String(stats.ticks);
                status.current.dataset.drops = String(stats.drops);
                status.current.textContent = `${stats.ticks} ticks, ${stats.drops} drops`;
            }
        }, TICK_MS);
        return () => clearInterval(timer);
    }, [running, feed, data, stats]);

    return (
        <div className="flex flex-col gap-3">
            <div className="flex items-center gap-3 text-sm">
                <p className="text-muted">
                    {WINDOW.toLocaleString("en")} points, {PER_TICK} more every{" "}
                    {TICK_MS} ms, the oldest {PER_TICK} dropped with them. Zoom
                    in at the right edge to follow the feed, pan back to stay
                    put. Hover, select and use the keyboard while it runs.
                </p>
                <span
                    ref={status}
                    data-testid="feed-status"
                    data-ticks="0"
                    data-drops="0"
                    className="ms-auto tabular-nums text-muted"
                />
                <FollowControl model={model} />
                <button
                    type="button"
                    data-testid="feed-toggle"
                    onClick={() => setRunning(!running)}
                    className="rounded border border-line px-2 py-1 hover:bg-soft"
                >
                    {running ? "Pause" : "Resume"}
                </button>
            </div>
            <Chart.Root
                model={model}
                data={data}
                insets={{ top: 16, bottom: 28, start: 56, end: 16 }}
                data-testid="chart"
                className="h-[360px] w-full select-none rounded-lg border border-line bg-base"
            >
                <Chart.Plot
                    aria-label="A live feed, one value a minute"
                    aria-roledescription="line chart"
                    className="cursor-crosshair outline-none data-focus-visible:outline-2 data-focus-visible:outline-ring data-panning:cursor-grabbing"
                >
                    <Chart.Gridlines
                        axisId="value"
                        lineClassName="stroke-line"
                    />
                    <Chart.Series itemClassName="text-series-1">
                        {drawLine}
                    </Chart.Series>
                    <Chart.Brush className="fill-accent/10 stroke-accent" />
                    <Chart.Axis axisId="time">
                        <Chart.AxisTicks>{timeTick}</Chart.AxisTicks>
                    </Chart.Axis>
                    <Chart.Axis axisId="value">
                        <Chart.AxisTicks>{valueTick}</Chart.AxisTicks>
                    </Chart.Axis>
                    <Chart.SelectedPoints>{selectedPoint}</Chart.SelectedPoints>
                    <Chart.Crosshair>
                        <Chart.CrosshairLine className="stroke-muted [stroke-dasharray:3_3]" />
                        <Chart.CrosshairMarker className="fill-base stroke-contrast stroke-2" />
                    </Chart.Crosshair>
                    <Chart.FocusIndicator
                        r={6}
                        data-testid="focus-indicator"
                        className="fill-none stroke-contrast stroke-2"
                    />
                </Chart.Plot>
                <Chart.Tooltip
                    data-testid="tooltip"
                    offset={12}
                    className="flex flex-col gap-0.5 rounded-md border border-line bg-base px-2 py-1 text-xs shadow-md"
                >
                    {tooltipContent}
                </Chart.Tooltip>
                <Chart.LiveRegion
                    data-testid="live-region"
                    className="sr-only"
                    format={formatAnnouncement}
                />
                <ViewCost stats={stats} />
                <FrameProbe />
            </Chart.Root>
        </div>
    );
}
