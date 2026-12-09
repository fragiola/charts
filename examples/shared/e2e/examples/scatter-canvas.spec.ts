import { expect, test } from "@playwright/test";
import {
    hoverPlot,
    openExample,
    openHosted,
    PLOT,
    paintedColor,
    paintedPixels,
    part,
    pointIn,
} from "../helpers";

// scatter-canvas: the points on a canvas (token mode), everything a person reads or touches in
// the SVG and HTML over it.

test("paints the points on a canvas, with no element per point", async ({
    page,
}) => {
    const stage = await openExample(page, "scatter-canvas");
    const canvas = part(stage, "canvas");
    await expect(canvas).toHaveAttribute("aria-hidden", "true");
    await expect(canvas).toHaveAttribute("data-mode", "tokens");
    await expect.poll(() => paintedPixels(stage)).toBeGreaterThan(5000);
    await expect(part(stage, "point")).toHaveCount(0);
    // the layers stack in document order: gridlines, the canvas, the plot
    const order = await part(stage, "root").evaluate((root) =>
        [...root.children].map((child) =>
            child.getAttribute("data-charts-part"),
        ),
    );
    expect(order.slice(0, 3)).toEqual(["layer", "canvas", "plot"]);
    await expect(stage.locator(PLOT)).toHaveAccessibleName(
        "Measurements in the North, East, South and West regions",
    );
});

test("the legend hides a region: the canvas repaints without it", async ({
    page,
}) => {
    const stage = await openExample(page, "scatter-canvas");
    await expect.poll(() => paintedPixels(stage)).toBeGreaterThan(5000);
    const all = await paintedPixels(stage);
    await stage.getByRole("button", { name: "South" }).click();
    await expect.poll(() => paintedPixels(stage)).toBeLessThan(all);
});

test("the pointer finds a point under it, and the tooltip says its values", async ({
    page,
}) => {
    const stage = await openExample(page, "scatter-canvas");
    // the middle of the plot is inside the clusters
    await hoverPlot(page, stage, 0.45, 0.5);
    await expect(part(stage, "crosshair-marker")).toBeVisible();
    await expect(stage.getByTestId("tooltip")).toHaveText(
        /(North|East|South|West)\s*-?[\d.]+, -?[\d.]+/,
    );
});

test("your own button resets the zoom through the model", async ({ page }) => {
    const stage = await openExample(page, "scatter-canvas");
    const reset = stage.getByRole("button", { name: "Reset zoom" });
    const root = part(stage, "root");
    await expect(reset).toBeDisabled();
    const point = await pointIn(stage.locator(PLOT));
    await page.mouse.move(point.x, point.y);
    await page.mouse.wheel(0, -600);
    await expect(root).toHaveAttribute("data-zoomed", "");
    await expect(reset).toBeEnabled();
    await reset.click();
    await expect(root).not.toHaveAttribute("data-zoomed");
    await expect(reset).toBeDisabled();
});

test("the keyboard walks the painted points: a focus indicator and a sentence", async ({
    page,
}) => {
    const stage = await openExample(page, "scatter-canvas");
    await stage.locator(PLOT).focus();
    // the series, then its first point
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await expect(part(stage, "focus-indicator")).toBeVisible();
    await expect(part(stage, "live-region")).toHaveText(
        /^(North|East|South|West), -?[\d.]+: -?[\d.]+\. Point [\d,]+ of 5,000\.$/,
    );
    await page.keyboard.press("Enter");
    await expect(part(stage, "point")).toHaveCount(1);
});

test("a theme change repaints the canvas from the new tokens", async ({
    page,
}) => {
    const frame = await openHosted(page, {
        id: "scatter-canvas",
        theme: "light",
    });
    await expect.poll(() => paintedColor(frame)).not.toBe("");
    const light = await paintedColor(frame);
    // the site's theme message: same shapes in dark, so the same pixel, in another colour
    await page.evaluate(() => {
        document
            .querySelector("iframe")
            ?.contentWindow?.postMessage(
                { type: "fragiola:example:theme", theme: "dark" },
                location.origin,
            );
    });
    await expect(frame.locator("body")).toHaveAttribute(
        "data-example-theme",
        "dark",
    );
    await expect.poll(() => paintedColor(frame)).not.toBe(light);
    expect(await paintedColor(frame)).not.toBe("");
});
