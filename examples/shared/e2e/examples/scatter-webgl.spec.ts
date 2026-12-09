import { expect, test } from "@playwright/test";
import {
    colouredPixels,
    hoverPlot,
    openExample,
    PLOT,
    part,
    pointIn,
} from "../helpers";

// scatter-webgl: 300,000 points drawn with WebGL, under the same SVG and HTML parts.

test("the painter draws the points, with no element per point", async ({
    page,
}) => {
    const stage = await openExample(page, "scatter-webgl");
    await expect(stage.locator(PLOT)).toHaveAccessibleName(
        "300,000 measurements in the North, East, South and West regions",
    );
    const canvas = part(stage, "webgl");
    await expect(canvas).toHaveAttribute("aria-hidden", "true");
    // what reached the screen: the canvas is not readable from the page
    await expect
        .poll(() => colouredPixels(page, canvas), { timeout: 20_000 })
        .toBeGreaterThan(5000);
    await expect(part(stage, "point")).toHaveCount(0);
});

test("the pointer and the wheel work as on any renderer", async ({ page }) => {
    const stage = await openExample(page, "scatter-webgl");
    await hoverPlot(page, stage, 0.45, 0.5);
    await expect(part(stage, "crosshair-marker")).toBeVisible();
    await expect(stage.getByTestId("tooltip")).toContainText(
        /North|East|South|West/,
    );
    const point = await pointIn(stage.locator(PLOT));
    await page.mouse.wheel(0, -600);
    const root = part(stage, "root");
    await expect(root).toHaveAttribute("data-zoomed", "");
    await expect
        .poll(() => colouredPixels(page, part(stage, "webgl")), {
            timeout: 20_000,
        })
        .toBeGreaterThan(1000);
    await page.mouse.dblclick(point.x, point.y);
    await expect(root).not.toHaveAttribute("data-zoomed");
});

test("the keyboard walks the painted points, in the app's sentences", async ({
    page,
}) => {
    const stage = await openExample(page, "scatter-webgl");
    await stage.locator(PLOT).focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await expect(part(stage, "focus-indicator")).toBeVisible();
    await expect(part(stage, "live-region")).toHaveText(
        /^(North|East|South|West), .*Point [\d,]+ of 75,000\.$/,
    );
});
