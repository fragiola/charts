import { expect, test } from "@playwright/test";
import {
    hoverPlot,
    openExample,
    PLOT,
    paintedPixels,
    part,
    pointIn,
} from "../helpers";

// scatter-300k: 300,000 points on a canvas, a brush on both axes, and the points it holds.

test("paints the points on a canvas, and the pointer finds one", async ({
    page,
}) => {
    const stage = await openExample(page, "scatter-300k");
    await expect(stage.locator(PLOT)).toHaveAccessibleName(
        "300,000 measurements in the North, East, South and West regions",
    );
    await expect.poll(() => paintedPixels(stage)).toBeGreaterThan(5000);
    await expect(part(stage, "point")).toHaveCount(0);
    await hoverPlot(page, stage, 0.45, 0.5);
    await expect(part(stage, "crosshair-marker")).toBeVisible();
    await expect(stage.getByTestId("tooltip")).toContainText(
        /North|East|South|West/,
    );
});

test("a brush counts the points it holds by region, and the button zooms to it", async ({
    page,
}) => {
    const stage = await openExample(page, "scatter-300k");
    const brushed = stage.getByTestId("brushed");
    const zoom = stage.getByRole("button", { name: "Zoom to region" });
    await expect(brushed).toHaveText("Shift + drag to brush a region");
    await expect(zoom).toBeDisabled();
    const plot = stage.locator(PLOT);
    const from = await pointIn(plot, 0.3, 0.3);
    const to = await pointIn(plot, 0.6, 0.6);
    await page.keyboard.down("Shift");
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 6 });
    await page.mouse.up();
    await page.keyboard.up("Shift");
    await expect(part(stage, "brush")).toBeVisible();
    await expect(brushed).toHaveText(/^[\d,]+ points in the region/);
    const total = Number(
        (await brushed.textContent())?.split(" ")[0]?.replaceAll(",", ""),
    );
    expect(total).toBeGreaterThan(0);
    expect(total).toBeLessThan(300_000);
    await zoom.click();
    const root = part(stage, "root");
    await expect(root).toHaveAttribute("data-zoomed", "");
    await expect(part(stage, "brush")).toHaveCount(0);
    await expect(brushed).toHaveText("Shift + drag to brush a region");
    await stage.getByRole("button", { name: "Reset", exact: true }).click();
    await expect(root).not.toHaveAttribute("data-zoomed");
});
