import { expect, test } from "@playwright/test";
import { openExample, PLOT, part, pointIn } from "../helpers";

// horizontal-bars: the category field on y, the bars along x.

test("runs the countries down the chart and the bars along x", async ({
    page,
}) => {
    const stage = await openExample(page, "horizontal-bars");
    const bars = part(stage, "bar");
    await expect(bars).toHaveCount(6);
    const boxes = [];
    for (const bar of await bars.all()) {
        const box = await bar.boundingBox();
        if (!box) throw new Error("no bounding box");
        boxes.push(box);
    }
    // they share their start and get shorter with the visits
    for (const box of boxes) expect(box.x).toBeCloseTo(boxes[0]?.x ?? 0, 0);
    expect(boxes[0]?.width).toBeGreaterThan(boxes[5]?.width ?? 0);
    // top-down, in the rows' order: the first country is the top bar
    for (let i = 1; i < boxes.length; i++) {
        expect(boxes[i]?.y ?? 0).toBeGreaterThan(boxes[i - 1]?.y ?? 0);
    }
    await expect(
        part(stage, "axis", { "data-axis-id": "y" }).locator("text").first(),
    ).toHaveText("Brazil");
    expect(boxes[0]?.width).toBeGreaterThan(boxes[0]?.height ?? 0);
    await expect(
        part(stage, "axis", { "data-axis-id": "y" }).locator("text"),
    ).toHaveCount(6);
    const root = await part(stage, "root").boundingBox();
    expect(Math.round(root?.height ?? 0)).toBeGreaterThanOrEqual(300);
});

test("a bar's tooltip reads its country and its visits", async ({ page }) => {
    const stage = await openExample(page, "horizontal-bars");
    const bar = part(stage, "bar").first();
    const point = await pointIn(bar);
    await page.mouse.move(point.x - 3, point.y);
    await page.mouse.move(point.x, point.y, { steps: 3 });
    await expect(bar).toHaveAttribute("data-hovered", "");
    const tooltip = stage.getByTestId("tooltip");
    await expect(tooltip).toContainText(/Brazil|Kenya/);
    await expect(part(tooltip, "tooltip-value")).toHaveText(/^[\d,]+$/);
});

test("Down and Up walk the countries the way they run, down the chart", async ({
    page,
}) => {
    const stage = await openExample(page, "horizontal-bars");
    const plot = stage.locator(PLOT);
    await plot.focus();
    await page.keyboard.press("ArrowDown");
    await expect(plot).toHaveAttribute("data-focus-level", "series");
    await page.keyboard.press("Enter");
    await expect(plot).toHaveAttribute("data-focus-level", "point");
    const indicator = part(stage, "focus-indicator");
    const top = async () => (await indicator.boundingBox())?.y ?? 0;
    const brazil = await top();
    await page.keyboard.press("ArrowDown");
    await expect.poll(top).toBeGreaterThan(brazil);
    await page.keyboard.press("ArrowUp");
    await expect.poll(top).toBe(brazil);
});
