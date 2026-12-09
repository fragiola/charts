import { expect, test } from "@playwright/test";
import { openExample, part, pointIn } from "../helpers";

// scatter: a point per row from two number fields.

test("draws a point per row and gridlines on both axes", async ({ page }) => {
    const stage = await openExample(page, "scatter");
    await expect(part(stage, "point")).toHaveCount(160);
    await expect(part(stage, "gridlines")).toHaveCount(2);
    // a scatter keeps the data's own ends: neither axis starts at zero
    for (const axisId of ["x", "y"]) {
        const labels = await part(stage, "axis", { "data-axis-id": axisId })
            .locator("text")
            .allTextContents();
        expect(labels.length).toBeGreaterThan(2);
        expect(labels).not.toContain("0");
    }
});

test("a point's tooltip reads its two values", async ({ page }) => {
    const stage = await openExample(page, "scatter");
    const point = await pointIn(part(stage, "point").nth(40));
    await page.mouse.move(point.x - 2, point.y - 2);
    await page.mouse.move(point.x, point.y, { steps: 3 });
    const tooltip = stage.getByTestId("tooltip");
    await expect(part(tooltip, "tooltip-title")).toHaveText(/^[\d.]+$/);
    await expect(part(tooltip, "tooltip-value")).toHaveText(/^[\d.]+$/);
});
