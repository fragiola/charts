// The baseline app (private): the Q1, Q2, Q7 and Q8 scenarios in ECharts, ECharts GL and uPlot, and
// the streaming one in uPlot and lightweight-charts, for comparison only (AGENTS.md rule 11), at
// `/<library>/<scenario>`. uPlot has no 5 M and 10 M pages:
// it drew 1 M points at under one frame a second (docs/reports/performance.md).

import { barsEcharts, barsVolumeEcharts } from "./echarts/bars.ts";
import { daysEcharts } from "./echarts/days.ts";
import { lineEcharts } from "./echarts/line-1m.ts";
import { scatterEcharts } from "./echarts/scatter-300k.ts";
import { scatterEchartsGl } from "./echarts/scatter-gl.ts";
import {
    liveFeedEcharts,
    syncedEcharts,
    walk5kEcharts,
} from "./echarts/walks-extra.ts";
import { streamingLightweight } from "./lightweight-charts/streaming.ts";
import { lineUplot } from "./uplot/line-1m.ts";
import { scatterUplot } from "./uplot/scatter-300k.ts";
import { streamingUplot } from "./uplot/streaming.ts";

const PAGES: Record<string, (root: HTMLElement) => void | Promise<void>> = {
    "/echarts/line-1m": lineEcharts,
    "/uplot/line-1m": lineUplot,
    "/echarts/scatter-300k": scatterEcharts,
    "/uplot/scatter-300k": scatterUplot,
    "/echarts/scatter-1m": (root) => scatterEcharts(root, 1_000_000),
    "/uplot/scatter-1m": (root) => scatterUplot(root, 1_000_000),
    "/echarts/scatter-5m": (root) => scatterEcharts(root, 5_000_000),
    "/echarts-gl/scatter-5m": (root) => scatterEchartsGl(root, 5_000_000),
    "/echarts/scatter-10m": (root) => scatterEcharts(root, 10_000_000),
    "/echarts-gl/scatter-10m": (root) => scatterEchartsGl(root, 10_000_000),
    "/echarts-gl/scatter-1m": (root) => scatterEchartsGl(root, 1_000_000),
    "/echarts/line-10m": (root) => lineEcharts(root, 10),
    "/uplot/line-10m": (root) => lineUplot(root, 10),
    // Epic H: a baseline for every playground scenario ECharts can draw
    "/echarts/bars": barsEcharts,
    // Epic #16: bars at volume (`?bars=`, 2 000 categories × 2 series by default)
    "/echarts/bars-volume": barsVolumeEcharts,
    "/echarts/days": daysEcharts,
    "/echarts/line-1m-area": (root) => lineEcharts(root, 3, { area: true }),
    "/echarts/line-2m": (root) => lineEcharts(root, 2),
    "/echarts/synced": syncedEcharts,
    "/echarts/live-feed": liveFeedEcharts,
    "/echarts/walk-5k": walk5kEcharts,
    // streaming: 100 points more every 100 ms on 1 M (`?view=tail`: the last 2 000 in view)
    "/uplot/streaming": streamingUplot,
    "/lightweight-charts/streaming": streamingLightweight,
};

const root = document.getElementById("root");
if (root) {
    const page = PAGES[location.pathname];
    if (page) {
        void page(root);
    } else {
        const heading = document.createElement("h1");
        heading.textContent = "Baseline";
        const list = document.createElement("ul");
        for (const path of Object.keys(PAGES)) {
            const item = document.createElement("li");
            const link = document.createElement("a");
            link.href = path;
            link.textContent = path;
            item.append(link);
            list.append(item);
        }
        root.append(heading, list);
    }
}
