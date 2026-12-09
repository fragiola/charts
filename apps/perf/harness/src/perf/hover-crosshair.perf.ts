// Cause A (docs/reports/performance.md; Issue #11): the hover on the painted scatter pages, with
// the hovered point's ring as an SVG part (`Chart.Crosshair`) and painted on a canvas of its own
// (`ChartCrosshairCanvas`, `?crosshair=canvas`), on the canvas and the WebGL painters, beside
// ECharts. The pointer sweep only, unthrottled and at 4× CPU. A report only:
// docs/reports/data/hover-crosshair-<volume>.json, never a gate (AGENTS.md rule 12).
import { test } from "@playwright/test";
import { BASELINE, PLAYGROUND } from "../../../../../scripts/ports.ts";
import { chartOf, compare, plotOf, type Renderer } from "./compare.ts";
import { writeReport } from "./report.ts";

for (const scenario of ["scatter-300k", "scatter-1m"]) {
    test(`perf: hover on ${scenario}, the crosshair in SVG and on its own canvas`, async ({
        page,
        browser,
    }) => {
        test.setTimeout(30 * 60_000);
        const url = `${PLAYGROUND}/${scenario}`;
        const renderers: Renderer[] = [
            { renderer: "fragiola-canvas", url, target: plotOf },
            {
                renderer: "fragiola-canvas, painted crosshair",
                url: `${url}?crosshair=canvas`,
                target: plotOf,
            },
            {
                renderer: "fragiola-webgl",
                url: `${url}?renderer=webgl`,
                target: plotOf,
            },
            {
                renderer: "fragiola-webgl, painted crosshair",
                url: `${url}?renderer=webgl&crosshair=canvas`,
                target: plotOf,
            },
            {
                renderer: "echarts",
                url: `${BASELINE}/echarts/${scenario}`,
                target: chartOf,
            },
        ];
        const runs = await compare(browser, page, {
            renderers,
            interactions: ["pointer-sweep"],
        });
        await writeReport(
            `hover-crosshair-${scenario.replace("scatter-", "")}`,
            browser,
            runs,
        );
    });
}
