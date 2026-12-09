// The core math's geometry, the same on the canvas and in SVG: the scenario draws one case per
// page twice from one view (the canvas in reds, SVG in blues over it); each layer is screenshotted
// alone and compared. Every solid pixel of one layer must have ink of the other within 1 device
// pixel, and the layers' ink centres per column must agree within 1 device pixel at the 95th
// percentile, at DPR 1 and 2, at rest and after a zoom (on a band axis for the vertical bars).
// In the stacked cases the middle series is nearly white in both layers, so the inner edges of
// the stack count, not only its outline.
import { expect, test } from "@playwright/test";
import "../page-globals.ts";
import { PLAYGROUND } from "../../../../../scripts/ports.ts";
import { alignment } from "./pixels.ts";

const CASES = [
    { id: "stacked-areas", part: "area" },
    { id: "expand-areas", part: "area" },
    // five lines in one picture: their ink must coincide; a column's centre over five strokes
    // moves with each stroke's anti-aliasing weight, so centres are compared one curve at a time
    { id: "curves", part: "line", centres: false },
    { id: "curves", only: "one", part: "line" },
    { id: "curves", only: "two", part: "line" },
    { id: "curves", only: "three", part: "line" },
    { id: "curves", only: "four", part: "line" },
    { id: "curves", only: "five", part: "line" },
    { id: "stacked-bars", part: "bar" },
    { id: "expand-bars", part: "bar" },
    { id: "horizontal-bars", part: "bar" },
    { id: "horizontal-stacked-bars", part: "bar" },
] as readonly {
    id: string;
    part: string;
    only?: string;
    centres?: boolean;
}[];

for (const deviceScaleFactor of [1, 2]) {
    test.describe(`geometry alignment at DPR ${deviceScaleFactor}`, () => {
        test.use({ deviceScaleFactor, colorScheme: "light" });

        for (const { id, part, only, centres = true } of CASES) {
            const name = only ? `${id} (${only})` : id;
            test(`${name}: canvas and SVG coincide within 1 device pixel, at rest and zoomed`, async ({
                page,
            }) => {
                await page.goto(
                    `${PLAYGROUND}/geometry-alignment?case=${id}${only ? `&only=${only}` : ""}`,
                );
                const root = page.getByTestId("chart");
                await expect(root).toHaveAttribute("data-case", id);
                await expect(
                    root.locator(`[data-charts-part="${part}"]`).first(),
                ).toBeAttached();
                await expect(root.locator("canvas")).toHaveAttribute(
                    "width",
                    /\d+/,
                );
                await expect
                    .poll(() =>
                        page.evaluate(
                            () =>
                                window.__chartsChart?.painter?.get(
                                    "paint-stats",
                                ).paints ?? 0,
                        ),
                    )
                    .toBeGreaterThan(0);

                const rest = await alignment(page);
                console.log(
                    `${name} DPR ${deviceScaleFactor} at rest`,
                    JSON.stringify(rest),
                );
                expect(rest.columns).toBeGreaterThan(0);
                expect(rest.distance).toBeLessThanOrEqual(1);
                if (centres)
                    expect(rest.centreOffset.p95).toBeLessThanOrEqual(1);

                const box = await root
                    .locator('[data-charts-part="plot"]')
                    .boundingBox();
                if (!box) throw new Error("no plot box");
                await page.mouse.move(
                    box.x + box.width * 0.4,
                    box.y + box.height / 2,
                );
                for (let notch = 0; notch < 3; notch++) {
                    await page.mouse.wheel(0, -100);
                    await page.waitForTimeout(30);
                }
                await expect(root).toHaveAttribute("data-zoomed", "");
                await expect(root).not.toHaveAttribute("data-zooming");
                const zoomed = await alignment(page);
                console.log(
                    `${name} DPR ${deviceScaleFactor} zoomed`,
                    JSON.stringify(zoomed),
                );
                expect(zoomed.columns).toBeGreaterThan(0);
                expect(zoomed.distance).toBeLessThanOrEqual(1);
                if (centres) {
                    expect(zoomed.centreOffset.p95).toBeLessThanOrEqual(1);
                }
            });
        }
    });
}
