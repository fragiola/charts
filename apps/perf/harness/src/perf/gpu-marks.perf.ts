// `gpu-marks` (Issue #14): the marks the WebGL and the worker painters gained, at volume. The
// `line-1m` and `line-1m-area` charts (3 series × 1 M points) with their series drawn in SVG, on
// the canvas, in WebGL (round joins, the area's fill) and in the worker, each interaction
// unthrottled and at 4× CPU. On a software rasterizer (headless Chromium's SwiftShader) the WebGL
// ones are left out, like at 5 M scatter points (decision 68): three million capsules a frame
// take it over ten seconds, which says nothing about a GPU (`PERF_SOFTWARE_WEBGL=1` keeps them);
// `pnpm perf:gpu gpu-marks` runs every one on the machine's GPU (docs/perf-gpu.md).
// A report only: docs/reports/data/gpu-marks.json, never a gate (AGENTS.md rule 12).
import { test } from "@playwright/test";
import { PLAYGROUND } from "../../../../../scripts/ports.ts";
import { compare, plotOf } from "./compare.ts";
import { probeGpu } from "./gpu.ts";
import { writeReport } from "./report.ts";

const PAINTERS = ["svg", "canvas", "webgl", "worker"] as const;

test("perf: gpu-marks, lines and areas in WebGL and in the worker", async ({
    page,
    browser,
}) => {
    test.setTimeout(120 * 60_000);
    const { gpu } = await probeGpu(browser);
    const software = !gpu && !process.env.PERF_SOFTWARE_WEBGL;
    const runs = await compare(browser, page, {
        renderers: [
            ["line", "line-1m"],
            ["area", "line-1m-area"],
        ].flatMap(([mark, scenario]) =>
            PAINTERS.filter(
                (painter) => !(software && painter === "webgl"),
            ).map((painter) => ({
                renderer: `${mark}-${painter}`,
                url: `${PLAYGROUND}/${scenario}?renderer=${painter}`,
                target: plotOf,
            })),
        ),
        panZoomNotches: 15,
    });
    await writeReport("gpu-marks", browser, runs);
});
