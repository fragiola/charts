// The PNG export of `@fragiola/charts-react/export` (#65) holds what every painter draws: the
// harness (`export-renderers`) draws one red line with the SVG layer, the canvas, WebGL or a
// worker, exports it, and shows the PNG below the chart. The image is compared with the chart on
// screen as the alignment tests compare two layers: the same columns hold the stroke, and its
// pixels lie within 1 device pixel of each other's, at DPR 1 and 2.
import { expect, type Page, test } from "@playwright/test";
import "../page-globals.ts";
import { PLAYGROUND } from "../../../../../scripts/ports.ts";
import { compareStrokes, screenshotOf } from "../alignment/pixels.ts";

/** The chart on screen, without the export button (HTML: never in the image). */
async function chartShot(page: Page) {
    const button = page.getByTestId("export-png");
    await button.evaluate((element) => {
        (element as HTMLElement).style.visibility = "hidden";
    });
    const shot = await screenshotOf(page.getByTestId("chart"));
    await button.evaluate((element) => {
        (element as HTMLElement).style.visibility = "";
    });
    return shot;
}

for (const deviceScaleFactor of [1, 2]) {
    test.describe(`the PNG export at DPR ${deviceScaleFactor}`, () => {
        test.use({ deviceScaleFactor, colorScheme: "light" });

        for (const renderer of ["svg", "canvas", "webgl", "worker"]) {
            test(`holds the line the ${renderer} renderer draws, where the screen shows it`, async ({
                page,
            }) => {
                await page.goto(
                    `${PLAYGROUND}/export-renderers?renderer=${renderer}`,
                );
                const root = page.getByTestId("chart");
                await expect(root).toHaveAttribute("data-renderer", renderer);
                const box = await root
                    .locator('[data-charts-part="plot"]')
                    .boundingBox();
                if (!box) throw new Error("no plot box");
                const across = box.width * deviceScaleFactor * 0.9;
                // the painter has drawn the line across the plot (a worker's canvas is read only
                // on screen)
                await expect
                    .poll(async () => {
                        const shot = await chartShot(page);
                        return (await compareStrokes(page, shot, shot)).columns;
                    })
                    .toBeGreaterThan(across);

                await page.getByTestId("export-png").click();
                const image = page.getByTestId("exported");
                await expect(image).toBeVisible();
                await expect
                    .poll(() =>
                        image.evaluate(
                            (element) =>
                                (element as HTMLImageElement).complete &&
                                (element as HTMLImageElement).naturalWidth,
                        ),
                    )
                    .toBeGreaterThan(0);
                // the image is the root's size at the window's pixel ratio
                const natural = await image.evaluate((element) => [
                    (element as HTMLImageElement).naturalWidth,
                    (element as HTMLImageElement).naturalHeight,
                ]);
                expect(natural).toEqual([
                    480 * deviceScaleFactor,
                    240 * deviceScaleFactor,
                ]);

                const compared = await compareStrokes(
                    page,
                    await chartShot(page),
                    await screenshotOf(image),
                );
                console.log(
                    `${renderer} at DPR ${deviceScaleFactor}`,
                    JSON.stringify(compared),
                );
                // not blank: the stroke crosses the image as it crosses the screen
                expect(compared.columns).toBeGreaterThan(across);
                expect(compared.distance).toBeLessThanOrEqual(1);
                expect(compared.centreOffset.p95).toBeLessThanOrEqual(1);
            });
        }
    });
}
