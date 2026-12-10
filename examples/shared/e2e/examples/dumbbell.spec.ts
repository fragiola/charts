import { expect, test } from "@playwright/test";
import { hoverPlot, openExample, PLOT, part } from "../helpers";

// dumbbell: a horizontal rule series from a base field to a value field, a head at each end.

test("draws a sideways bar between two heads per row", async ({ page }) => {
    const stage = await openExample(page, "dumbbell");
    const rules = part(stage, "rule");
    await expect(rules).toHaveCount(5);
    await expect(rules.first()).toHaveAttribute(
        "data-orientation",
        "horizontal",
    );
    // a head at each end: the base end and the value end
    await expect(part(stage, "point")).toHaveCount(10);
    // the rules run along x: wider than tall
    const box = await rules.first().boundingBox();
    expect(box?.width ?? 0).toBeGreaterThan(box?.height ?? 0);
});

test("the tooltip reads the team, its score and its earlier one", async ({
    page,
}) => {
    const stage = await openExample(page, "dumbbell");
    await hoverPlot(page, stage, 0.75, 0.1);
    const tooltip = stage.getByTestId("tooltip");
    await expect(part(tooltip, "tooltip-title")).toHaveText("Platform");
    await expect(part(tooltip, "tooltip-value")).toHaveCount(2);
    await expect(
        part(tooltip, "tooltip-value", { "data-field": "base" }),
    ).toHaveText("62");
});

test("Down walks the teams top-down, Up walks back", async ({ page }) => {
    const stage = await openExample(page, "dumbbell");
    const plot = stage.locator(PLOT);
    await plot.focus();
    await page.keyboard.press("ArrowDown");
    await expect(plot).toHaveAttribute("data-focus-level", "series");
    // the series is ringed too, in every framework
    await expect(
        part(stage, "focus-indicator", { "data-level": "series" }),
    ).toBeAttached();
    await page.keyboard.press("Enter");
    await expect(plot).toHaveAttribute("data-focus-level", "point");
    const indicator = part(stage, "focus-indicator");
    const top = async () => (await indicator.boundingBox())?.y ?? 0;
    const platform = await top();
    await page.keyboard.press("ArrowDown");
    await expect.poll(top).toBeGreaterThan(platform);
    await page.keyboard.press("ArrowUp");
    await expect.poll(top).toBe(platform);
});
