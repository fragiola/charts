import { expect, test } from "@playwright/test";
import { openExample, PLOT, part, pointIn } from "../helpers";

// bubble: a scatter series with a size field, each point's area following its size.

test("draws a bubble per row, each at its own radius", async ({ page }) => {
    const stage = await openExample(page, "bubble");
    const points = part(stage, "point");
    await expect(points).toHaveCount(7);
    const radii = (await points.evaluateAll((elements) =>
        elements.map((element) => Number(element.getAttribute("r"))),
    )) as number[];
    // the most sold plan is the largest bubble (sizeRange's top), the least sold the smallest
    expect(Math.max(...radii)).toBe(28);
    expect(radii[0]).toBe(28);
    expect(radii[6]).toBe(Math.min(...radii));
    expect(radii[6]).toBeGreaterThan(4);
    // the area follows the size: Plus sold 4100, Basic 5200
    const area = (r: number) => r - 4;
    expect(area(radii[2] as number) / area(radii[0] as number)).toBeCloseTo(
        Math.sqrt(4100 / 5200),
        2,
    );
});

test("a bubble's tooltip reads its price, rating and units sold, from past the hover's reach", async ({
    page,
}) => {
    const stage = await openExample(page, "bubble");
    const bubble = part(stage, "point").first();
    const centre = await pointIn(bubble);
    // 26 px left of the largest bubble's centre (radius 28): still on it
    await page.mouse.move(centre.x - 30, centre.y);
    await page.mouse.move(centre.x - 26, centre.y, { steps: 3 });
    const tooltip = stage.getByTestId("tooltip");
    await expect(part(tooltip, "tooltip-title")).toHaveText("12");
    await expect(part(tooltip, "tooltip-value")).toHaveText(["3.4", "5,200"]);
    await expect(
        part(tooltip, "tooltip-value", { "data-field": "size" }),
    ).toHaveText("5,200");
});

test("the focus indicator circles a focused bubble at its radius", async ({
    page,
}) => {
    const stage = await openExample(page, "bubble");
    await stage.locator(PLOT).focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    const ring = part(stage, "focus-indicator", { "data-level": "point" });
    await expect(ring).toHaveAttribute("r", "28");
});
