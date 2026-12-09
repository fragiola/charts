// Streaming (Epic #9, Issue #8): 1 M points, 100 more every 100 ms, with no input: Fragiola's
// `data.append` beside uPlot's `setData`, lightweight-charts' `update()` and ECharts' `setOption`,
// each on its own page (apps/perf/src/kit/feed.ts, the playground's `live-feed`). Two views: the
// whole window in view (`streaming`), and the last 2 000 points in view, following the newest
// (`streaming-tail`). Beside the presented frames, each tick's own cost as the page records it:
// the library call and the microtasks it queued. A report only:
// docs/reports/data/streaming.json and streaming-tail.json, never a gate (AGENTS.md rule 12).
import { type Locator, type Page, test } from "@playwright/test";
import "../../../../playground/e2e/src/page-globals.ts";
import { BASELINE, PLAYGROUND } from "../../../../../scripts/ports.ts";
import { chartOf, compare, plotOf, type Renderer } from "./compare.ts";
import { distribution } from "./harness.ts";
import { inPage } from "./in-page.ts";
import { narrow, writeReport } from "./report.ts";

const TAIL_POINTS = 2000;
const MINUTE = 60_000;

/**
 * Zooms the playground's feed to its last 2 000 points: a wheel notch and "Go live" first, so the
 * viewport is a zoomed one that ends at the newest point, then that end's last 2 000 minutes.
 */
async function followTail(page: Page, target: Locator): Promise<void> {
    const box = await target.boundingBox();
    if (!box) throw new Error("no target box");
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, -100);
    await page.getByTestId("feed-live").click();
    await page.evaluate(
        (span) => {
            const model = window.__chartsChart?.model;
            const end = Number(
                document.querySelector<HTMLElement>(
                    '[data-testid="feed-follow"]',
                )?.dataset.end,
            );
            if (!model || !Number.isFinite(end))
                throw new Error("the feed exposes no model or no end");
            model.run("viewport.zoom", {
                axisId: "time",
                domain: [end - span, end],
            });
        },
        (TAIL_POINTS - 1) * MINUTE,
    );
    // a tick between React's last render and the zoom leaves the end one tick behind: "Go live"
    // moves the same span to the newest point
    const live = page.getByTestId("feed-live");
    if (await live.isEnabled()) await live.click();
    await page.waitForTimeout(300);
    const follow = page.getByTestId("feed-follow");
    if ((await follow.getAttribute("data-following")) === null)
        throw new Error("the zoomed feed is not following its newest point");
    // the mouse leaves the plot: no hover while the feed is measured
    await page.mouse.move(2, 2);
}

const renderersOf = (view: "all" | "tail"): readonly Renderer[] => {
    const query = view === "tail" ? "?view=tail" : "";
    return [
        {
            renderer: "fragiola-svg",
            url: `${PLAYGROUND}/live-feed`,
            target: plotOf,
            ...(view === "tail" ? { prepare: followTail } : {}),
        },
        {
            renderer: "uplot",
            url: `${BASELINE}/uplot/streaming${query}`,
            target: chartOf,
        },
        {
            renderer: "lightweight-charts",
            url: `${BASELINE}/lightweight-charts/streaming${query}`,
            target: chartOf,
        },
        {
            renderer: "echarts",
            url: `${BASELINE}/echarts/live-feed${query}`,
            target: chartOf,
        },
    ];
};

for (const [scenario, view] of [
    ["streaming", "all"],
    ["streaming-tail", "tail"],
] as const) {
    test(`perf: ${scenario}, Fragiola beside uPlot, lightweight-charts and ECharts`, async ({
        page,
        browser,
    }) => {
        test.setTimeout(45 * 60_000);
        const renderers = renderersOf(view);
        const ticks: Record<string, Record<string, unknown>> = {};
        const runs = await compare(browser, page, {
            interactions: ["stream"],
            renderers,
            extra: async (extraPage, cpuThrottling) => {
                const byRenderer: Record<string, unknown> = {};
                for (const renderer of narrow(
                    "PERF_RENDERERS",
                    renderers,
                    (one) => one.renderer,
                )) {
                    byRenderer[renderer.renderer] = await inPage(
                        extraPage,
                        renderer.url,
                        cpuThrottling,
                        async (p) => {
                            await renderer.prepare?.(p, renderer.target(p));
                            await p.evaluate(() => {
                                const stats = window.__chartsFeed;
                                if (!stats) return;
                                stats.appendMs.length = 0;
                                stats.viewMs?.splice(0);
                            });
                            await p.waitForTimeout(5000);
                            const stats = await p.evaluate(
                                () => window.__chartsFeed,
                            );
                            if (!stats)
                                throw new Error("the feed exposes no stats");
                            return {
                                ticks: stats.appendMs.length,
                                appendMs: distribution(stats.appendMs),
                                ...(stats.viewMs
                                    ? { viewMs: distribution(stats.viewMs) }
                                    : {}),
                            };
                        },
                    );
                }
                ticks[`${cpuThrottling}x`] = byRenderer;
            },
        });
        await writeReport(scenario, browser, runs, { ticks });
    });
}
