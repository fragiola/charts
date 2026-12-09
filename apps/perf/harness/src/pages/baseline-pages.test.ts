import { expect, test } from "@playwright/test";
import { BASELINE } from "../../../../../scripts/ports.ts";

// The baseline pages only need to render: they are measured, never asserted on (AGENTS.md rule 12).
for (const library of ["echarts", "uplot"]) {
    for (const scenario of ["line-1m", "scatter-300k"]) {
        test(`the ${library} baseline renders ${scenario}`, async ({
            page,
        }) => {
            await page.goto(`${BASELINE}/${library}/${scenario}`);
            await page.waitForFunction(
                () => window.__chartsFirstRender !== undefined,
            );
            await expect(
                page.getByTestId("chart").locator("canvas").first(),
            ).toBeVisible();
        });
    }
}

// Epic H: the pages added so every playground scenario has an ECharts counterpart
for (const path of [
    "/echarts/bars",
    "/echarts/bars-volume",
    "/echarts/bars-volume?bars=20000",
    "/echarts/days",
    "/echarts/line-1m-area",
    "/echarts/line-2m",
    "/echarts/synced",
    "/echarts/live-feed",
    "/echarts/walk-5k",
    "/echarts/live-feed?view=tail",
    "/uplot/streaming",
    "/uplot/streaming?view=tail",
    "/lightweight-charts/streaming",
    "/lightweight-charts/streaming?view=tail",
]) {
    test(`the baseline renders ${path}`, async ({ page }) => {
        await page.goto(`${BASELINE}${path}`);
        await page.waitForFunction(
            () => window.__chartsFirstRender !== undefined,
        );
        await expect(page.locator("canvas").first()).toBeVisible();
    });
}

// the streaming pages keep taking points: each records the ticks it handed to its library
for (const path of [
    "/echarts/live-feed",
    "/uplot/streaming",
    "/lightweight-charts/streaming",
]) {
    test(`the baseline keeps streaming at ${path}`, async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));
        await page.goto(`${BASELINE}${path}`);
        await page.waitForFunction(
            () => (window.__chartsFeed?.ticks ?? 0) >= 3,
        );
        expect(errors).toEqual([]);
    });
}
