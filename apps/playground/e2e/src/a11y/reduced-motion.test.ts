// Reduced motion (Epic #22, Issue #21). The charts' only motion is the canvas painters' blend:
// after a gesture that drew sampled steps, the exact frame fades in over the last step (150 ms).
// Under `prefers-reduced-motion: reduce` (read through the host) it is put at once. The WebGL and
// the worker painters have no motion at all: their paint-stats know no blend.
import { expect, type Page, test } from "@playwright/test";
import "../page-globals.ts";
import { PLAYGROUND } from "../../../../../scripts/ports.ts";

const stats = (page: Page) =>
    page.evaluate(() => {
        const chart = window.__chartsChart;
        const painted = chart?.painter?.get("paint-stats");
        return {
            ready: chart !== undefined && (painted?.paints ?? 0) > 0,
            gesture:
                (chart?.engine.is("zooming") ?? false) ||
                (chart?.engine.is("panning") ?? false),
            pending: painted?.pending ?? false,
            previewing: painted?.previewing ?? false,
            blending: painted?.blending ?? false,
            blends: painted?.blends,
            steps: (painted?.sampledSteps ?? 0) + (painted?.exactSteps ?? 0),
            sampled: painted?.sampledSteps ?? 0,
            stepsReady: painted?.stepsReady,
        };
    });

/** Waits for the exact frame of the view at rest. */
async function rest(page: Page) {
    await expect
        .poll(
            async () => {
                const now = await stats(page);
                return (
                    now.ready &&
                    !now.gesture &&
                    !now.pending &&
                    !now.previewing &&
                    !now.blending
                );
            },
            { timeout: 120_000, intervals: [100, 250, 500] },
        )
        .toBe(true);
}

/** A wheel zoom over the middle of the plot, in steps. */
async function zoom(page: Page, notches: number, delta: number) {
    const box = await page
        .getByTestId("chart")
        .locator('[data-charts-part="plot"]')
        .boundingBox();
    if (!box) throw new Error("no plot box");
    await page.mouse.move(box.x + box.width * 0.4, box.y + box.height / 2);
    for (let notch = 0; notch < notches; notch++) {
        await page.mouse.wheel(0, delta);
        await page.waitForTimeout(30);
    }
}

const PAINTERS = [
    {
        name: "the canvas painter (scatter-1m)",
        url: "scatter-1m?renderer=canvas&progressive=100000",
        notches: 24,
        delta: -120,
    },
    {
        name: "the canvas marks painter (pipeline-shapes)",
        url: "pipeline-shapes?renderer=canvas&points=300000",
        notches: 3,
        delta: -40,
    },
] as const;

for (const painter of PAINTERS) {
    test(`${painter.name}: the exact frame blends in after a gesture, and is put at once under reduced motion`, async ({
        page,
    }) => {
        test.setTimeout(300_000);
        const run = async (reducedMotion: "reduce" | "no-preference") => {
            await page.emulateMedia({ reducedMotion });
            await page.goto(`${PLAYGROUND}/${painter.url}`);
            await page.waitForFunction(
                () => window.__chartsFirstRender !== undefined,
                { timeout: 120_000 },
            );
            await rest(page);
            // the canvas painter's sample order is built in idle time after the first frames
            await expect
                .poll(async () => (await stats(page)).stepsReady ?? true, {
                    timeout: 60_000,
                })
                .toBe(true);
            expect(
                await page.evaluate(
                    () =>
                        matchMedia("(prefers-reduced-motion: reduce)").matches,
                ),
            ).toBe(reducedMotion === "reduce");
            await zoom(page, painter.notches, painter.delta);
            await rest(page);
            return stats(page);
        };
        const moving = await run("no-preference");
        // the gesture drew sampled steps, so there was a step's picture to blend from
        expect(moving.sampled).toBeGreaterThan(0);
        expect(moving.blends).toBeGreaterThan(0);
        const still = await run("reduce");
        expect(still.sampled).toBeGreaterThan(0);
        expect(still.blends).toBe(0);
        expect(still.blending).toBe(false);
    });
}

for (const [name, url] of [
    ["the WebGL painter", "scatter-1m?renderer=webgl"],
    ["the worker painter", "scatter-1m-worker"],
] as const) {
    test(`${name} has no motion to reduce: a zoom is applied in its frame, with or without the preference`, async ({
        page,
    }) => {
        test.setTimeout(120_000);
        for (const reducedMotion of ["no-preference", "reduce"] as const) {
            await page.emulateMedia({ reducedMotion });
            await page.goto(`${PLAYGROUND}/${url}`);
            await page.waitForFunction(
                () => window.__chartsFirstRender !== undefined,
                { timeout: 120_000 },
            );
            await expect
                .poll(async () => (await stats(page)).ready, {
                    timeout: 60_000,
                })
                .toBe(true);
            await zoom(page, 4, -120);
            await expect
                .poll(async () => (await stats(page)).gesture)
                .toBe(false);
            const now = await stats(page);
            // no blend exists on these painters: nothing is tweened after the gesture
            expect(now.blends).toBeUndefined();
            expect(now.blending).toBe(false);
            expect(
                await page.evaluate(
                    () =>
                        Object.keys(
                            window.__chartsChart?.model?.get("viewport") ?? {},
                        ).length,
                ),
            ).toBeGreaterThan(0);
        }
    });
}
