// Q7 (docs/plan.md): `scatter-1m`, 1 M clustered points on the Fragiola canvas, in a worker
// (`scatter-1m-worker`) and with WebGL, beside ECharts (large mode), ECharts GL (`scatterGL`) and
// uPlot (faceted mode), each interaction unthrottled and at 4× CPU, plus the
// hit-testing per pointer move. On a software rasterizer (headless Chromium's SwiftShader) the
// WebGL renderers of both sides are left out, as at 5 M and 10 M (decision 68: ECharts GL takes
// seconds per frame there, which says nothing about a GPU; `PERF_SOFTWARE_WEBGL=1` keeps them);
// `pnpm perf:gpu` runs them on the machine's GPU. A report only:
// docs/reports/data/scatter-1m.json, never a gate (AGENTS.md rule 12).
import { test } from "@playwright/test";
import { BASELINE, PLAYGROUND } from "../../../../../scripts/ports.ts";
import { chartOf, compare, plotOf, type Renderer } from "./compare.ts";
import { withoutSoftwareWebgl } from "./gpu.ts";
import { hitTest, inPage } from "./in-page.ts";
import { compareLoads } from "./load.ts";
import { writeReport } from "./report.ts";

test("perf: scatter-1m, Fragiola canvas, worker and WebGL beside ECharts, ECharts GL and uPlot", async ({
    page,
    browser,
}) => {
    test.setTimeout(90 * 60_000);
    const hit: Record<string, unknown> = {};
    const url = `${PLAYGROUND}/scatter-1m`;
    const all: Renderer[] = [
        { renderer: "fragiola-canvas", url, target: plotOf },
        {
            renderer: "fragiola-worker",
            url: `${PLAYGROUND}/scatter-1m-worker`,
            target: plotOf,
        },
        {
            renderer: "fragiola-webgl",
            url: `${url}?renderer=webgl`,
            target: plotOf,
        },
        {
            renderer: "echarts",
            url: `${BASELINE}/echarts/scatter-1m`,
            target: chartOf,
        },
        {
            renderer: "echarts-gl",
            url: `${BASELINE}/echarts-gl/scatter-1m`,
            target: chartOf,
        },
        {
            renderer: "uplot",
            url: `${BASELINE}/uplot/scatter-1m`,
            target: chartOf,
        },
    ];
    const { renderers, skipped } = await withoutSoftwareWebgl(browser, all);
    const runs = await compare(browser, page, {
        renderers,
        extra: async (current, cpuThrottling) => {
            hit[`${cpuThrottling}x`] = await inPage(
                current,
                url,
                cpuThrottling,
                (p) => hitTest(p),
            );
        },
    });
    const loads = await compareLoads(page, renderers);
    await writeReport("scatter-1m", browser, runs, {
        skipped,
        hitTest: hit,
        loads,
    });
});
