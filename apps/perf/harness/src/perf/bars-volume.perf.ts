// Bars at volume (Epic #16, Issue #15): the hidden `bars-volume` page, 2 000 and 20 000
// categories × 2 grouped series on a band axis, drawn in SVG (a `rect` per bar), on the canvas
// and in WebGL, beside ECharts' bars in `large` mode with an inside data zoom, each interaction
// unthrottled and at 4× CPU. uPlot and lightweight-charts have no page here: neither has a
// grouped bar series on a category axis without a plugin of the app's own. On a software
// rasterizer the WebGL page is left out, as everywhere (decision 68; `PERF_SOFTWARE_WEBGL=1`
// keeps it). A report only: docs/reports/data/bars-2k.json and bars-20k.json, never a gate
// (AGENTS.md rule 12).
import { test } from "@playwright/test";
import { BASELINE, PLAYGROUND } from "../../../../../scripts/ports.ts";
import { chartOf, compare, plotOf, type Renderer } from "./compare.ts";
import { withoutSoftwareWebgl } from "./gpu.ts";
import { writeReport } from "./report.ts";

for (const [name, bars] of [
    ["bars-2k", 2000],
    ["bars-20k", 20_000],
] as const) {
    test(`perf: ${name}, Fragiola's painters beside ECharts`, async ({
        page,
        browser,
    }) => {
        test.setTimeout(60 * 60_000);
        const url = `${PLAYGROUND}/bars-volume?bars=${bars}`;
        const all: Renderer[] = [
            {
                renderer: "fragiola-svg",
                url: `${url}&renderer=svg`,
                target: plotOf,
            },
            {
                renderer: "fragiola-canvas",
                url: `${url}&renderer=canvas`,
                target: plotOf,
            },
            {
                renderer: "fragiola-webgl",
                url: `${url}&renderer=webgl`,
                target: plotOf,
            },
            {
                renderer: "echarts",
                url: `${BASELINE}/echarts/bars-volume?bars=${bars}`,
                target: chartOf,
            },
        ];
        const { renderers, skipped } = await withoutSoftwareWebgl(browser, all);
        const runs = await compare(browser, page, { renderers });
        await writeReport(name, browser, runs, { skipped });
    });
}
