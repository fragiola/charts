import { expect, test } from "@playwright/test";
import { hoverPlot, openExample, PLOT, part } from "../helpers";

// basic-line: a line from rows in a few lines, every part drawing its default structure.

test("draws the line, both axes and their labels from the rows alone", async ({
    page,
}) => {
    const stage = await openExample(page, "basic-line");
    await expect(stage.locator(PLOT)).toHaveAccessibleName(
        "Revenue per month in 2025",
    );
    await expect(part(stage, "line")).toHaveCount(1);
    const months = await part(stage, "axis", { "data-axis-id": "x" })
        .locator("text")
        .allTextContents();
    expect(months).toHaveLength(12);
    expect(months.slice(0, 3)).toEqual(["Jan", "Feb", "Mar"]);
    const values = await part(stage, "axis", { "data-axis-id": "y" })
        .locator("text")
        .allTextContents();
    expect(values.length).toBeGreaterThan(2);
    for (const value of values) expect(value).toMatch(/^\d+$/);
    expect(await part(stage, "gridline").count()).toBeGreaterThan(2);
});

test("a point sits in the middle of its month's band, over its tick", async ({
    page,
}) => {
    const stage = await openExample(page, "basic-line");
    const path = await part(stage, "line").getAttribute("d");
    const xs = [...(path ?? "").matchAll(/[ML]\s*(-?[\d.]+)/g)].map((match) =>
        Number(match[1]),
    );
    expect(xs).toHaveLength(12);
    const plot = await stage.locator(PLOT).boundingBox();
    const marks = part(stage, "axis", { "data-axis-id": "x" }).locator(
        '[data-charts-part="axis-tick-mark"]',
    );
    await expect(marks).toHaveCount(12);
    for (const [index, x] of xs.entries()) {
        const box = await marks.nth(index).boundingBox();
        if (!box || !plot) throw new Error("no bounding box");
        expect(Math.abs(box.x + box.width / 2 - plot.x - x)).toBeLessThan(1);
    }
});

test("the pointer shows the crosshair and a tooltip of the row's values", async ({
    page,
}) => {
    const stage = await openExample(page, "basic-line");
    await expect(part(stage, "tooltip")).toHaveCount(0);
    await hoverPlot(page, stage);
    await expect(part(stage, "crosshair-marker")).toBeVisible();
    const tooltip = part(stage, "tooltip");
    await expect(part(tooltip, "tooltip-title")).toHaveText(/^[A-Z][a-z]{2}$/);
    await expect(part(tooltip, "tooltip-label")).toHaveText("revenue");
    await expect(part(tooltip, "tooltip-value")).toHaveText(/^\d+$/);
    await page.mouse.move(2, 2);
    await expect(part(stage, "tooltip")).toHaveCount(0);
});

test("the chart keeps its aspect as its container narrows", async ({
    page,
}) => {
    const stage = await openExample(page, "basic-line");
    const ratio = async () => {
        const box = await part(stage, "root").boundingBox();
        if (!box) throw new Error("no bounding box");
        return box.width / box.height;
    };
    expect(await ratio()).toBeCloseTo(2, 1);
    await page.setViewportSize({ width: 480, height: 700 });
    await expect.poll(ratio).toBeCloseTo(2, 1);
    await expect(part(stage, "line")).toHaveCount(1);
});
