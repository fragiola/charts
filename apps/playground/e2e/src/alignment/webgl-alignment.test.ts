// Q3 for the WebGL painter: the scenario's red layer drawn by WebGL (`?renderer=webgl`) and the
// blue SVG stroke over it fall on the same pixels, at DPR 1 and 2, at rest and after a zoom, by
// the canvas' rule (every solid pixel of one stroke has ink of the other within the tolerance,
// the per-column centres agree within it at the 95th percentile). Zoomed in, both draw every
// point and the tolerance is 1 device pixel. At rest the SVG draws its min-max path, downsampled
// per CSS pixel, where WebGL draws every segment of the data: the two agree per CSS pixel, so the
// tolerance is one CSS pixel plus a device pixel of anti-aliasing (2 device pixels at DPR 1, 3 at
// DPR 2; docs/decisions.md). The measured numbers
// are logged for the reports. The plot's outer 2 CSS pixels are left out: WebGL draws the segment
// that enters the plot from a point outside it (clipped by the scissor), the view's SVG path
// starts at the first point inside.
import { expect, test } from "@playwright/test";
import "../page-globals.ts";
import { PLAYGROUND } from "../../../../../scripts/ports.ts";
import { alignment } from "./pixels.ts";

/** The scenario's start and end insets, plus the 2 CSS pixels of an entering segment. */
const EDGE_CSS = 16 + 2;

for (const deviceScaleFactor of [1, 2]) {
    test.describe(`WebGL alignment at DPR ${deviceScaleFactor}`, () => {
        test.use({ deviceScaleFactor, colorScheme: "light" });

        test("WebGL and SVG strokes coincide, within a CSS pixel at rest and a device pixel zoomed", async ({
            page,
        }) => {
            await page.goto(`${PLAYGROUND}/hybrid-alignment?renderer=webgl`);
            const root = page.getByTestId("chart");
            await expect(root).toHaveAttribute("data-renderer", "webgl");
            await expect(
                root.locator('[data-charts-part="line"]'),
            ).toHaveAttribute("d", /^M/);
            await expect
                .poll(() =>
                    page.evaluate(
                        () =>
                            window.__chartsChart?.painter?.get("paint-stats")
                                .paints ?? 0,
                    ),
                )
                .toBeGreaterThan(0);
            const box = await root
                .locator('[data-charts-part="plot"]')
                .boundingBox();
            if (!box) throw new Error("no plot box");

            const rest = await alignment(page, EDGE_CSS * deviceScaleFactor);
            console.log(
                `WebGL DPR ${deviceScaleFactor} at rest`,
                JSON.stringify(rest),
            );
            expect(rest.columns).toBeGreaterThan(
                box.width * deviceScaleFactor * 0.9,
            );
            // one CSS pixel (the SVG's downsampling bucket) and a device pixel of anti-aliasing
            const atRest = deviceScaleFactor + 1;
            expect(rest.distance).toBeLessThanOrEqual(atRest);
            expect(rest.centreOffset.p95).toBeLessThanOrEqual(atRest);

            await page.mouse.move(
                box.x + box.width * 0.4,
                box.y + box.height / 2,
            );
            for (let notch = 0; notch < 6; notch++) {
                await page.mouse.wheel(0, -100);
                await page.waitForTimeout(30);
            }
            await expect(root).toHaveAttribute("data-zoomed", "");
            await expect(root).not.toHaveAttribute("data-zooming");
            const zoomed = await alignment(page, EDGE_CSS * deviceScaleFactor);
            console.log(
                `WebGL DPR ${deviceScaleFactor} zoomed`,
                JSON.stringify(zoomed),
            );
            expect(zoomed.columns).toBeGreaterThan(
                box.width * deviceScaleFactor * 0.9,
            );
            expect(zoomed.distance).toBeLessThanOrEqual(1);
            expect(zoomed.centreOffset.p95).toBeLessThanOrEqual(1);
        });

        // A dense line (Issue #15): 200 000 points on the plot are drawn from a level of
        // detail, each block of at most half a device pixel by its lowest and highest value.
        // The SVG draws the same min-max idea per CSS pixel, so the rule at rest is the one
        // above; zoomed until every segment is drawn again, it is one device pixel.
        test("a dense line drawn from a level of detail coincides with the SVG stroke, and a zoom uploads nothing", async ({
            page,
        }) => {
            // three captures of the plot and 44 wheel steps over 200 000 points: on a software
            // GPU shared with other workers this takes longer than the default time, never less
            // work, so it gets three times the timeout; no assertion changes
            test.slow();
            await page.goto(
                `${PLAYGROUND}/hybrid-alignment?renderer=webgl&points=200000`,
            );
            const root = page.getByTestId("chart");
            await expect(root).toHaveAttribute("data-renderer", "webgl");
            await expect(
                root.locator('[data-charts-part="line"]'),
            ).toHaveAttribute("d", /^M/);
            const stats = () =>
                page.evaluate(
                    () =>
                        window.__chartsChart?.painter?.get(
                            "paint-stats",
                        ) as unknown as {
                            paints: number;
                            pending: boolean;
                            points: number;
                            segments: number;
                            uploads: number;
                            tailUploads: number;
                        },
                );
            await expect
                .poll(async () => {
                    const now = await stats();
                    return now.paints > 0 && !now.pending;
                })
                .toBe(true);
            const before = await stats();
            // a level, not every segment
            expect(before.points).toBe(200_000);
            expect(before.segments).toBeLessThan(before.points / 4);
            const box = await root
                .locator('[data-charts-part="plot"]')
                .boundingBox();
            if (!box) throw new Error("no plot box");
            const rest = await alignment(page, EDGE_CSS * deviceScaleFactor);
            console.log(
                `WebGL level of detail DPR ${deviceScaleFactor} at rest`,
                JSON.stringify({ ...rest, segments: before.segments }),
            );
            expect(rest.columns).toBeGreaterThan(
                box.width * deviceScaleFactor * 0.9,
            );
            const atRest = deviceScaleFactor + 1;
            expect(rest.distance).toBeLessThanOrEqual(atRest);
            expect(rest.centreOffset.p95).toBeLessThanOrEqual(atRest);

            // a first zoom: still a level (a finer one, or the same), still within the rule
            await page.mouse.move(
                box.x + box.width * 0.4,
                box.y + box.height / 2,
            );
            for (let notch = 0; notch < 4; notch++) {
                await page.mouse.wheel(0, -100);
                await page.waitForTimeout(30);
            }
            await expect(root).toHaveAttribute("data-zoomed", "");
            await expect(root).not.toHaveAttribute("data-zooming");
            const partly = await stats();
            expect(partly.segments).toBeLessThan(partly.points / 2);
            const mid = await alignment(page, EDGE_CSS * deviceScaleFactor);
            console.log(
                `WebGL level of detail DPR ${deviceScaleFactor} zoomed`,
                JSON.stringify({ ...mid, segments: partly.segments }),
            );
            expect(mid.distance).toBeLessThanOrEqual(atRest);
            expect(mid.centreOffset.p95).toBeLessThanOrEqual(atRest);

            // down to where every segment is drawn
            await page.mouse.move(
                box.x + box.width * 0.4,
                box.y + box.height / 2,
            );
            for (let notch = 0; notch < 40; notch++) {
                await page.mouse.wheel(0, -100);
                await page.waitForTimeout(30);
            }
            await expect(root).not.toHaveAttribute("data-zooming");
            await expect
                .poll(async () => {
                    const now = await stats();
                    return now.segments === now.points - 1;
                })
                .toBe(true);
            const exact = await alignment(page, EDGE_CSS * deviceScaleFactor);
            console.log(
                `WebGL level of detail DPR ${deviceScaleFactor} every segment`,
                JSON.stringify(exact),
            );
            expect(exact.distance).toBeLessThanOrEqual(1);
            expect(exact.centreOffset.p95).toBeLessThanOrEqual(1);
            // the levels changed by the attributes' offset alone
            const after = await stats();
            expect(after.uploads).toBe(before.uploads);
            expect(after.tailUploads).toBe(before.tailUploads);
        });
    });
}
