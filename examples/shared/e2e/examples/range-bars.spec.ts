import { expect, test } from "@playwright/test";
import { openExample, PLOT, part, pointIn } from "../helpers";

// range-bars: horizontal floating bars from a start date to an end date, on a time axis.

test("floats each task from its start to its end, down the chart", async ({
    page,
}) => {
    const stage = await openExample(page, "range-bars");
    const bars = part(stage, "bar");
    await expect(bars).toHaveCount(5);
    const boxes = [];
    for (const bar of await bars.all()) {
        const box = await bar.boundingBox();
        if (!box) throw new Error("no bounding box");
        boxes.push(box);
    }
    // top-down in the rows' order, each starting later than the one before
    for (let i = 1; i < boxes.length; i++) {
        expect(boxes[i]?.y ?? 0).toBeGreaterThan(boxes[i - 1]?.y ?? 0);
        expect(boxes[i]?.x ?? 0).toBeGreaterThan(boxes[i - 1]?.x ?? 0);
    }
    // Build is the longest task
    const widths = boxes.map((box) => box.width);
    expect(Math.max(...widths)).toBe(widths[2]);
    await expect(
        part(stage, "axis", { "data-axis-id": "y" }).locator("text").first(),
    ).toHaveText("Research");
    // the value axis is a time axis: its labels are months, not numbers
    await expect(
        part(stage, "axis", { "data-axis-id": "x" }).locator("text").first(),
    ).toHaveText(/[A-Za-z]/);
});

test("a bar's tooltip reads its end and its start", async ({ page }) => {
    const stage = await openExample(page, "range-bars");
    const bar = part(stage, "bar").nth(2);
    const point = await pointIn(bar);
    await page.mouse.move(point.x - 3, point.y);
    await page.mouse.move(point.x, point.y, { steps: 3 });
    await expect(bar).toHaveAttribute("data-hovered", "");
    const tooltip = stage.getByTestId("tooltip");
    await expect(tooltip).toContainText("Build");
    await expect(part(tooltip, "tooltip-value")).toHaveCount(2);
    await expect(
        part(tooltip, "tooltip-value", { "data-field": "base" }),
    ).toHaveText(/Mar/);
});

test("Down walks the tasks down the chart", async ({ page }) => {
    const stage = await openExample(page, "range-bars");
    const plot = stage.locator(PLOT);
    await plot.focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(plot).toHaveAttribute("data-focus-level", "point");
    const indicator = part(stage, "focus-indicator");
    const top = async () => (await indicator.boundingBox())?.y ?? 0;
    const first = await top();
    await page.keyboard.press("ArrowDown");
    await expect.poll(top).toBeGreaterThan(first);
});
