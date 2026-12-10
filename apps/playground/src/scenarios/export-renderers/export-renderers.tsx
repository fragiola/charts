// Harness: one red line drawn by the renderer `?renderer=` names (`svg`, `canvas`, `webgl`,
// `worker`) on white, and a button that exports the chart as a PNG (`useChartExport`, from
// `@fragiola/charts-react/export`) into an image below it, so the e2e test compares the image with
// the chart on screen for every painter (#65).
import {
    Chart,
    type ChartDocument,
    createChartData,
} from "@fragiola/charts-react";
import { ChartCanvas } from "@fragiola/charts-react/canvas";
import { useChartExport } from "@fragiola/charts-react/export";
import { ChartWebgl } from "@fragiola/charts-react/webgl";
import { ChartWorkerCanvas } from "@fragiola/charts-react/worker";
import { useState } from "react";

type Renderer = "svg" | "canvas" | "webgl" | "worker";

const DOCUMENT: ChartDocument = {
    version: 1,
    axes: [
        { id: "x", dimension: "x", scale: "linear" },
        { id: "y", dimension: "y", scale: "linear" },
    ],
    series: [{ id: "wave", kind: "line", xAxisId: "x", yAxisId: "y" }],
};

/** A slow wave over 200 points: a stroke that crosses the whole plot, up and down. */
function createData() {
    const data = createChartData();
    const x = new Float64Array(200).map((_, index) => index);
    data.set("wave", { x, y: x.map((at) => Math.sin(at / 20)) });
    return data;
}

const data = createData();

const INSETS = { top: 16, bottom: 16, start: 16, end: 16 };
const PAINTER_TOKENS = "[--charts-color:#ff0000] [--charts-line-width:3]";

/** The worker of the worker painter, started by the app (the library never starts one). */
const startWorker = () =>
    new Worker(new URL("../../kit/paint-worker.ts", import.meta.url), {
        type: "module",
    });

/** The documents this scenario mounts (tests/playground-documents.test.ts validates them). */
export const DOCUMENTS: readonly ChartDocument[] = [DOCUMENT];

/** The button: inside the root, where `useChartExport` finds the chart and its painter. */
function ExportPng(props: { onExport: (url: string) => void }) {
    const exports = useChartExport();
    const { onExport } = props;
    return (
        <button
            type="button"
            data-testid="export-png"
            onClick={async () => {
                // at the window's pixel ratio, as the screen shows it
                const png = await exports.png({ background: "#ffffff" });
                onExport(URL.createObjectURL(png));
            }}
            className="absolute end-2 top-2 rounded-md border border-line bg-base px-2 py-1 text-sm"
        >
            Export PNG
        </button>
    );
}

export default function ExportRenderers() {
    const asked = new URLSearchParams(window.location.search).get("renderer");
    const renderer: Renderer =
        asked === "canvas" || asked === "webgl" || asked === "worker"
            ? asked
            : "svg";
    const [url, setUrl] = useState<string | null>(null);
    return (
        <div className="flex flex-col gap-3">
            <Chart.Root
                document={DOCUMENT}
                data={data}
                insets={INSETS}
                data-testid="chart"
                data-renderer={renderer}
                className="relative h-[240px] w-[480px] bg-[#ffffff]"
            >
                {renderer === "canvas" ? (
                    <ChartCanvas className={PAINTER_TOKENS} />
                ) : renderer === "webgl" ? (
                    <ChartWebgl className={PAINTER_TOKENS} />
                ) : renderer === "worker" ? (
                    <ChartWorkerCanvas
                        className={PAINTER_TOKENS}
                        worker={startWorker}
                    />
                ) : null}
                <Chart.Plot
                    aria-label="A wave"
                    aria-roledescription="line chart"
                >
                    {renderer === "svg" ? (
                        <Chart.Series>
                            {() => (
                                <Chart.Line className="fill-none stroke-[#ff0000] stroke-[3]" />
                            )}
                        </Chart.Series>
                    ) : null}
                </Chart.Plot>
                <ExportPng onExport={setUrl} />
            </Chart.Root>
            {url ? (
                <img
                    src={url}
                    alt="The exported chart"
                    data-testid="exported"
                    className="h-[240px] w-[480px]"
                />
            ) : null}
        </div>
    );
}
