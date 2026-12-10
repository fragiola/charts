import { expect, test } from "@playwright/test";
import { openExample, PLOT, part, pointIn } from "../helpers";

// time-bars: one bar per month on a time axis, each as wide as its month.

test("draws a bar per month, as wide as the month", async ({ page }) => {
    const stage = await openExample(page, "time-bars");
    const bars = part(stage, "bar");
    await expect(bars).toHaveCount(12);
    const boxes = [];
    for (const bar of await bars.all()) {
        const box = await bar.boundingBox();
        if (!box) throw new Error("no bounding box");
        boxes.push(box);
    }
    // left to right, January first
    for (let i = 1; i < boxes.length; i++) {
        expect(boxes[i]?.x ?? 0).toBeGreaterThan(boxes[i - 1]?.x ?? 0);
    }
    // February (28 days) is narrower than January and March (31), April (30) between
    const [january, february, march, april] = boxes.map((box) => box.width);
    expect(february ?? 0).toBeLessThan(january ?? 0);
    expect(Math.abs((january ?? 0) - (march ?? 0))).toBeLessThan(0.5);
    expect((february ?? 0) / (january ?? 1)).toBeCloseTo(28 / 31, 1);
    expect(april ?? 0).toBeGreaterThan(february ?? 0);
    expect(april ?? 0).toBeLessThan(january ?? 0);
    // the axis is a time axis: its labels are dates
    await expect(
        part(stage, "axis", { "data-axis-id": "month" })
            .locator("text")
            .first(),
    ).toHaveText(/[A-Za-z]/);
});

test("a bar's tooltip reads its month and its rainfall", async ({ page }) => {
    const stage = await openExample(page, "time-bars");
    const bar = part(stage, "bar").nth(10);
    const point = await pointIn(bar);
    await page.mouse.move(point.x - 3, point.y);
    await page.mouse.move(point.x, point.y, { steps: 3 });
    await expect(bar).toHaveAttribute("data-hovered", "");
    const tooltip = stage.getByTestId("tooltip");
    await expect(tooltip).toContainText("Rainfall");
    await expect(tooltip).toContainText("Nov");
    await expect(part(tooltip, "tooltip-value")).toHaveText("121");
});

test("Right walks the months in order", async ({ page }) => {
    const stage = await openExample(page, "time-bars");
    const plot = stage.locator(PLOT);
    await plot.focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await expect(plot).toHaveAttribute("data-focus-level", "point");
    const indicator = part(stage, "focus-indicator");
    const left = async () => (await indicator.boundingBox())?.x ?? 0;
    const first = await left();
    await page.keyboard.press("ArrowRight");
    await expect.poll(left).toBeGreaterThan(first);
});
