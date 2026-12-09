// Q4 on canvas: the 300 k clustered points, unsorted, reachable by keyboard in x order. The marks
// are pixels, so everything a screen reader or the keyboard needs is in the DOM layer above
// them: the plot's tab stop and name, the focus ring, the live region with the app's sentences,
// the keymap help and a virtualised data table (docs/plan.md, Q4).
import {
    Chart,
    type ChartDocument,
    type ChartPointDatum,
    type Tick,
} from "@fragiola/charts-react";
import { ChartCanvas } from "@fragiola/charts-react/canvas";
import { useId } from "react";
import { announce } from "../../kit/announce/announce.ts";
import { DataTablePanel } from "../../kit/data-table-panel.tsx";
import { dataset } from "../../kit/dataset/dataset.ts";
import { format } from "../../kit/format/format.ts";
import { FrameProbe } from "../../kit/frame-probe.tsx";
import { KeymapHelp } from "../../kit/keymap-help.tsx";

const NAMES = ["North", "East", "South", "West", "Centre", "Edge"];
const COLORS = [
    "text-series-1",
    "text-series-2",
    "text-series-3",
    "text-series-4",
    "text-series-5",
    "text-series-6",
];
const ordinalOf = (seriesId: string) => Number(seriesId.split("-")[1]) - 1;
const nameOf = (seriesId: string) =>
    `${NAMES[ordinalOf(seriesId)] ?? seriesId} cluster`;
const colorOf = (seriesId: string) => COLORS[ordinalOf(seriesId)] ?? "";

const INSETS = { top: 16, bottom: 28, start: 48, end: 16 };

const DOCUMENT: ChartDocument = {
    version: 1,
    axes: [
        { id: "x", dimension: "x", scale: "linear", nice: true },
        { id: "y", dimension: "y", scale: "linear", nice: true },
    ],
    series: dataset.clusterIds.map((id) => ({
        id,
        kind: "scatter",
        xAxisId: "x",
        yAxisId: "y",
    })),
};

const CANVAS_TOKENS = [
    ...dataset.clusterIds.map(
        (id, index) =>
            `[--charts-series-${id}-color:var(--palette-series-${index + 1})]`,
    ),
    "[--charts-point-size:2]",
    "[--charts-unselected-opacity:0.25]",
].join(" ");

const formatAnnouncement = announce.formatter({
    seriesName: nameOf,
    x: format.number,
    y: format.number,
});

const tick = (offset: "x" | "y") => (value: Tick) => (
    <Chart.AxisTick tick={value}>
        {offset === "x" ? (
            <text y={18} textAnchor="middle" className="fill-muted text-[11px]">
                {format.number(value.value)}
            </text>
        ) : (
            <text
                x={-8}
                dy="0.32em"
                textAnchor="end"
                className="fill-muted text-[11px]"
            >
                {format.number(value.value)}
            </text>
        )}
    </Chart.AxisTick>
);
const xTick = tick("x");
const yTick = tick("y");

const selectedPoint = (point: ChartPointDatum) => (
    <Chart.Point
        point={point}
        r={5}
        className={`fill-none stroke-current stroke-2 ${colorOf(point.seriesId)}`}
    />
);

/** The documents this scenario mounts (tests/playground-documents.test.ts validates them). */
export const DOCUMENTS: readonly ChartDocument[] = [DOCUMENT];

export default function A11yScatter() {
    const data = dataset.scatter();
    const summaryId = useId();
    return (
        <div className="flex flex-col gap-3">
            <p id={summaryId} className="text-sm text-muted">
                {dataset.scatterPoints.toLocaleString("en")} points in six
                clusters, drawn on a canvas. The arrows choose a cluster, Enter
                opens it; then the arrows move through it from left to right,
                Down and Up change cluster, and Escape goes back.
            </p>
            <Chart.Root
                document={DOCUMENT}
                data={data}
                insets={INSETS}
                className="flex flex-col gap-3"
            >
                <div
                    data-testid="chart"
                    className="relative h-[420px] w-full select-none rounded-lg border border-line bg-base"
                >
                    <Chart.Layer>
                        <Chart.Gridlines
                            axisId="y"
                            lineClassName="stroke-line"
                        />
                    </Chart.Layer>
                    <ChartCanvas className={CANVAS_TOKENS} />
                    <Chart.Plot
                        aria-label="Six clusters of points"
                        aria-roledescription="scatter plot"
                        aria-describedby={summaryId}
                        className="cursor-crosshair rounded-lg outline-none data-focus-visible:outline-2 data-focus-visible:outline-ring"
                    >
                        <Chart.Axis axisId="x">
                            <Chart.AxisTicks>{xTick}</Chart.AxisTicks>
                        </Chart.Axis>
                        <Chart.Axis axisId="y">
                            <Chart.AxisTicks>{yTick}</Chart.AxisTicks>
                        </Chart.Axis>
                        <Chart.SelectedPoints>
                            {selectedPoint}
                        </Chart.SelectedPoints>
                        <Chart.FocusIndicator
                            r={6}
                            data-testid="focus-indicator"
                            className="fill-none stroke-contrast stroke-2"
                        />
                    </Chart.Plot>
                    <Chart.LiveRegion
                        data-testid="live-region"
                        className="sr-only"
                        format={formatAnnouncement}
                    />
                </div>
                <KeymapHelp />
                <DataTablePanel
                    seriesIds={dataset.clusterIds}
                    seriesName={nameOf}
                    xLabel="x"
                    yLabel="y"
                    x={format.number}
                    y={format.number}
                    perSeries
                />
                <FrameProbe />
            </Chart.Root>
        </div>
    );
}
