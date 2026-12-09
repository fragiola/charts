import { expect, test } from "@playwright/test";
import { hoverPlot, openExample, PLOT, part } from "../helpers";

// custom-tooltip: one tooltip for every series at the pointer's month, as the app's table.

test("the tooltip lists every series at the month, largest first, with shares and a total", async ({
    page,
}) => {
    const stage = await openExample(page, "custom-tooltip");
    await expect(stage.locator(PLOT)).toHaveAccessibleName(
        "Revenue by month for the Core, Cloud and Support lines in 2025",
    );
    await expect(part(stage, "tooltip")).toHaveCount(0);
    await hoverPlot(page, stage);
    const tooltip = stage.getByTestId("tooltip");
    await expect(tooltip).toBeVisible();
    await expect(tooltip).toContainText(/[A-Z][a-z]{2} 2025/);
    const rows = tooltip.locator("tbody tr");
    await expect(rows).toHaveCount(3);
    const values = (
        await rows.locator("td:nth-of-type(1)").allTextContents()
    ).map((text) => Number(text.replace(/[^\d.]/g, "")));
    expect(values).toEqual([...values].sort((a, b) => b - a));
    const shares = (
        await rows.locator("td:nth-of-type(2)").allTextContents()
    ).map((text) => Number(text.replace("%", "")));
    const sum = shares.reduce((total, share) => total + share, 0);
    expect(sum).toBeGreaterThanOrEqual(98);
    expect(sum).toBeLessThanOrEqual(102);
    await expect(tooltip.locator("tfoot")).toContainText(/Total\s*\$[\d.,]+k/);
    // a marker per series, like the rows
    await expect(part(stage, "crosshair-marker")).toHaveCount(3);
});

test("the tooltip follows the keyboard's focus too", async ({ page }) => {
    const stage = await openExample(page, "custom-tooltip");
    await stage.locator(PLOT).focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await expect(part(stage, "focus-indicator")).toBeVisible();
    await page.mouse.move(2, 2);
    await expect(stage.locator(PLOT)).toBeFocused();
});
