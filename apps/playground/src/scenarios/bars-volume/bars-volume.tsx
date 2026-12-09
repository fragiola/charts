// Bars at volume (Epic #16, Issue #15), a harness page for the perf matrix: `?bars=` categories
// (2 000 by default) × 2 grouped series on a band axis, drawn in SVG (a `rect` per bar) or, with
// `?renderer=canvas|webgl`, by that painter from the series' buffers. Wheel zoom and drag pan
// act on the band axis, as in every chart; the hover is the DOM's on every renderer.
import {
    type BarRect,
    Chart,
    type ChartDocument,
    type ChartSeriesState,
    createChartData,
    type HoverTarget,
} from "@fragiola/charts-react";
import { ChartCanvas } from "@fragiola/charts-react/canvas";
import { ChartWebgl } from "@fragiola/charts-react/webgl";
import { categorySeries } from "charts-datasets";
import { useRef, useState } from "react";
import { FrameProbe } from "../../kit/frame-probe.tsx";
import type { ProbedPainter } from "../../kit/probe.ts";

const INSETS = { top: 16, bottom: 16, start: 16, end: 16 };
const IDS = ["one", "two"] as const;
const DEFAULT_BARS = 2000;

/** The document of the categories and two grouped bar series. */
function barsDocument(categories: readonly string[]): ChartDocument {
    return {
        version: 1,
        axes: [
            { id: "place", dimension: "x", scale: "band", categories },
            { id: "value", dimension: "y", scale: "linear" },
        ],
        series: IDS.map((id) => ({
            id,
            kind: "bar" as const,
            xAxisId: "place",
            yAxisId: "value",
        })),
    };
}

/** The seeded set the comparison page draws too (apps/perf, `/echarts/bars-volume`). */
const setOf = (bars: number) =>
    categorySeries({ categories: bars, series: IDS.length, seed: 7 });

function create(bars: number) {
    const set = setOf(bars);
    const data = createChartData();
    const places = Float64Array.from({ length: bars }, (_, i) => i);
    IDS.forEach((id, series) => {
        data.set(id, { x: places, y: set.values[series] as Float64Array });
    });
    return { data, document: barsDocument(set.categories) };
}

type Renderer = "svg" | "canvas" | "webgl";

const COLORS: Record<string, string> = {
    one: "text-series-1",
    two: "text-series-2",
};
const PAINTER_TOKENS = [
    "[--charts-series-one-color:var(--palette-series-1)]",
    "[--charts-series-two-color:var(--palette-series-2)]",
].join(" ");

const seriesColor = (state: ChartSeriesState) => COLORS[state.seriesId];
const drawBar = (bar: BarRect) => (
    <Chart.Bar bar={bar} className="fill-current" />
);
const drawBars = () => <Chart.Bars>{drawBar}</Chart.Bars>;
const tooltipContent = (target: HoverTarget) => (
    <span className="tabular-nums">
        {target.seriesId} {target.index}: {target.y.toFixed(1)}
    </span>
);

/** The documents this scenario mounts (tests/playground-documents.test.ts validates them). */
export const DOCUMENTS: readonly ChartDocument[] = [
    barsDocument(setOf(DEFAULT_BARS).categories),
];

export default function BarsVolume() {
    const [{ data, document, renderer, bars }] = useState(() => {
        const query = new URLSearchParams(window.location.search);
        const asked = Number(query.get("bars"));
        const count =
            asked >= 1 ? Math.min(Math.floor(asked), 200_000) : DEFAULT_BARS;
        const wanted = query.get("renderer");
        return {
            ...create(count),
            bars: count,
            renderer: (wanted === "canvas" || wanted === "webgl"
                ? wanted
                : "svg") as Renderer,
        };
    });
    const painter = useRef<ProbedPainter | null>(null);
    const keep = (value: ProbedPainter | null) => {
        painter.current = value;
    };
    return (
        <Chart.Root
            document={document}
            data={data}
            insets={INSETS}
            data-testid="chart"
            data-renderer={renderer}
            data-bars={bars}
            className="h-[420px] w-full select-none rounded-lg border border-line bg-base"
        >
            {renderer === "canvas" ? (
                <ChartCanvas painterRef={keep} className={PAINTER_TOKENS} />
            ) : renderer === "webgl" ? (
                <ChartWebgl painterRef={keep} className={PAINTER_TOKENS} />
            ) : null}
            <Chart.Plot className="cursor-crosshair">
                {renderer === "svg" ? (
                    <Chart.Series itemClassName={seriesColor}>
                        {drawBars}
                    </Chart.Series>
                ) : null}
            </Chart.Plot>
            <Chart.Tooltip
                align="end"
                offset={12}
                className="flex rounded-md border border-line bg-base px-2 py-1 text-xs shadow-md"
            >
                {tooltipContent}
            </Chart.Tooltip>
            <FrameProbe painter={painter} />
        </Chart.Root>
    );
}
