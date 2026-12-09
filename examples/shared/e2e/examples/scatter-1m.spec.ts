import { expect, test } from "@playwright/test";
import {
    hoverPlot,
    openExample,
    PLOT,
    paintedPixels,
    part,
    pointIn,
} from "../helpers";

// scatter-1m: a million points on a canvas, on the main thread.

test("paints a million points on one canvas, with no element per point", async ({
    page,
}) => {
    const stage = await openExample(page, "scatter-1m");
    await expect(stage.locator(PLOT)).toHaveAccessibleName(
        "A million measurements in the North, East, South and West regions",
    );
    await expect(part(stage, "canvas")).toHaveAttribute("aria-hidden", "true");
    await expect.poll(() => paintedPixels(stage)).toBeGreaterThan(5000);
    await expect(part(stage, "point")).toHaveCount(0);
});

test("the pointer finds a point among the million, and the wheel zooms into them", async ({
    page,
}) => {
    const stage = await openExample(page, "scatter-1m");
    await expect.poll(() => paintedPixels(stage)).toBeGreaterThan(5000);
    await hoverPlot(page, stage, 0.45, 0.5);
    await expect(part(stage, "crosshair-marker")).toBeVisible();
    await expect(stage.getByTestId("tooltip")).toContainText(
        /North|East|South|West/,
    );
    const point = await pointIn(stage.locator(PLOT));
    await page.mouse.wheel(0, -600);
    await expect(part(stage, "root")).toHaveAttribute("data-zoomed", "");
    await expect.poll(() => paintedPixels(stage)).toBeGreaterThan(1000);
    await page.mouse.dblclick(point.x, point.y);
    await expect(part(stage, "root")).not.toHaveAttribute("data-zoomed");
});

test("the keyboard walks the painted points, in the app's sentences", async ({
    page,
}) => {
    const stage = await openExample(page, "scatter-1m");
    await stage.locator(PLOT).focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await expect(part(stage, "focus-indicator")).toBeVisible();
    await expect(part(stage, "live-region")).toHaveText(
        /^(North|East|South|West), .*Point [\d,]+ of 250,000\.$/,
    );
});
