import { expect, test } from "@playwright/test";
import { openExample, PLOT, part, pointIn } from "../helpers";

// horizontal-area: an area along y (orientation horizontal), measured on x from zero, on a
// reversed depth axis.

test("runs down the depth axis and fills from zero along x", async ({
    page,
}) => {
    const stage = await openExample(page, "horizontal-area");
    await expect(part(stage, "series")).toHaveAttribute(
        "data-orientation",
        "horizontal",
    );
    await expect(part(stage, "area")).toHaveCount(1);
    const area = await part(stage, "area").boundingBox();
    const plot = await stage.locator(PLOT).boundingBox();
    if (!area || !plot) throw new Error("no box");
    // the area spans most of the plot's height (less its insets), taller than wide, from the
    // left, zero degrees
    expect(area.height).toBeGreaterThan(plot.height * 0.75);
    expect(area.x).toBeLessThan(plot.x + plot.width * 0.2);
    // the depth axis reads top-down: the surface first
    const depths = part(stage, "axis", { "data-axis-id": "y" }).locator("text");
    await expect(depths.first()).toHaveText("0");
    // the temperature axis starts at zero
    await expect(
        part(stage, "axis", { "data-axis-id": "x" }).locator("text").first(),
    ).toHaveText("0");
});

test("the tooltip reads the depth nearest the pointer's height, and its temperature", async ({
    page,
}) => {
    const stage = await openExample(page, "horizontal-area");
    const tooltip = stage.getByTestId("tooltip");
    const area = part(stage, "area");
    // the pointer far to the right of the area, at its height: the point at that depth
    const hover = async (y: number) => {
        const point = await pointIn(area, 1.05, y);
        await page.mouse.move(point.x - 4, point.y - 4);
        await page.mouse.move(point.x, point.y, { steps: 3 });
    };
    // near the top: the surface, the warmest water
    await hover(0.01);
    await expect(part(tooltip, "tooltip-title")).toHaveText("0");
    await expect(part(tooltip, "tooltip-value")).toHaveText("24.5");
    // at the bottom: 1,000 metres
    await hover(0.99);
    await expect(part(tooltip, "tooltip-title")).toHaveText("1,000");
    await expect(part(tooltip, "tooltip-value")).toHaveText("4.3");
});

test("Down walks deeper", async ({ page }) => {
    const stage = await openExample(page, "horizontal-area");
    const plot = stage.locator(PLOT);
    await plot.focus();
    await page.keyboard.press("ArrowDown");
    await expect(plot).toHaveAttribute("data-focus-level", "series");
    await page.keyboard.press("Enter");
    await expect(plot).toHaveAttribute("data-focus-level", "point");
    const indicator = part(stage, "focus-indicator");
    const top = async () => (await indicator.boundingBox())?.y ?? 0;
    const surface = await top();
    await page.keyboard.press("ArrowDown");
    await expect.poll(top).toBeGreaterThan(surface);
    await page.keyboard.press("ArrowUp");
    await expect.poll(top).toBe(surface);
});
