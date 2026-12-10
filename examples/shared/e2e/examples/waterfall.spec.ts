import { expect, test } from "@playwright/test";
import { openExample, part, pointIn } from "../helpers";

// waterfall: the steps of a sum as floating bars, the falls marked, the totals from zero.

test("each step starts where the one before ends, the falls marked", async ({
    page,
}) => {
    const stage = await openExample(page, "waterfall");
    const bars = part(stage, "bar");
    await expect(bars).toHaveCount(7);
    const decreasing = await bars.evaluateAll((all) =>
        all.map((bar) => bar.hasAttribute("data-decreasing")),
    );
    // revenue, cost, gross, operating, other income, tax, net
    expect(decreasing).toEqual([false, true, false, true, false, true, false]);
    const boxes = [];
    for (const bar of await bars.all()) {
        const box = await bar.boundingBox();
        if (!box) throw new Error("no bounding box");
        boxes.push(box);
    }
    const [revenue, cost, gross, operating] = boxes;
    if (!revenue || !cost || !gross || !operating) throw new Error("bars");
    // the cost hangs from the revenue's top; the gross total starts at zero, where revenue does
    expect(cost.y).toBeCloseTo(revenue.y, 0);
    expect(gross.y + gross.height).toBeCloseTo(revenue.y + revenue.height, 0);
    expect(gross.y).toBeCloseTo(cost.y + cost.height, 0);
    expect(operating.y).toBeCloseTo(gross.y, 0);
});

test("a step's tooltip reads its end and its start", async ({ page }) => {
    const stage = await openExample(page, "waterfall");
    const bar = part(stage, "bar").nth(1);
    const point = await pointIn(bar);
    await page.mouse.move(point.x - 3, point.y);
    await page.mouse.move(point.x, point.y, { steps: 3 });
    await expect(bar).toHaveAttribute("data-hovered", "");
    const tooltip = stage.getByTestId("tooltip");
    await expect(tooltip).toContainText("Cost of sales");
    await expect(
        part(tooltip, "tooltip-value", { "data-field": "base" }),
    ).toHaveText("420");
    await expect(part(tooltip, "tooltip-value").first()).toHaveText("240");
});
