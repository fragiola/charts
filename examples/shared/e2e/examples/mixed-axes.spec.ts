import { expect, test } from "@playwright/test";
import { hoverPlot, openExample, PLOT, part } from "../helpers";

// mixed-axes: bars and a line sharing the months, each on its own value axis.

test("measures the line on a second axis at the plot's end", async ({
    page,
}) => {
    const stage = await openExample(page, "mixed-axes");
    await expect(part(stage, "bar")).toHaveCount(6);
    await expect(part(stage, "line")).toHaveCount(1);
    const left = await part(stage, "axis", { "data-axis-id": "y" })
        .locator("text")
        .allTextContents();
    const right = await part(stage, "axis", { "data-axis-id": "rate" })
        .locator("text")
        .allTextContents();
    const greatest = (labels: string[]) =>
        Math.max(...labels.map((label) => Number(label.replace(/,/g, ""))));
    expect(greatest(left)).toBeGreaterThan(500);
    expect(greatest(right)).toBeLessThan(10);
    const y = await part(stage, "axis", { "data-axis-id": "y" }).boundingBox();
    const rate = await part(stage, "axis", {
        "data-axis-id": "rate",
    }).boundingBox();
    expect(rate?.x ?? 0).toBeGreaterThan((y?.x ?? 0) + 200);
});

test("the rate's ticks sit on the orders' gridlines (alignTicks)", async ({
    page,
}) => {
    const stage = await openExample(page, "mixed-axes");
    const centres = async (axisId: string) => {
        const marks = part(stage, "axis", { "data-axis-id": axisId }).locator(
            '[data-charts-part="axis-tick-mark"]',
        );
        await expect(marks.first()).toBeAttached();
        const boxes = await marks.evaluateAll((elements) =>
            elements.map((element) => {
                const box = element.getBoundingClientRect();
                return box.y + box.height / 2;
            }),
        );
        return boxes.sort((a, b) => a - b);
    };
    const left = await centres("y");
    const right = await centres("rate");
    expect(left.length).toBeGreaterThan(2);
    expect(right).toHaveLength(left.length);
    right.forEach((centre, index) => {
        expect(Math.abs(centre - (left[index] as number))).toBeLessThan(0.5);
    });
});

test("the line's points sit over the middle of the bars", async ({ page }) => {
    const stage = await openExample(page, "mixed-axes");
    const path = await part(stage, "line").getAttribute("d");
    const xs = [...(path ?? "").matchAll(/[ML]\s*(-?[\d.]+)/g)].map((match) =>
        Number(match[1]),
    );
    expect(xs).toHaveLength(6);
    const plot = await stage.locator(PLOT).boundingBox();
    for (const [index, x] of xs.entries()) {
        const bar = await part(stage, "bar").nth(index).boundingBox();
        if (!bar || !plot) throw new Error("no bounding box");
        expect(Math.abs(bar.x + bar.width / 2 - plot.x - x)).toBeLessThan(1);
    }
});

test("the tooltip reads the month's orders and conversion", async ({
    page,
}) => {
    const stage = await openExample(page, "mixed-axes");
    await hoverPlot(page, stage, 0.5, 0.7);
    const tooltip = stage.getByTestId("tooltip");
    await expect(part(tooltip, "tooltip-label")).toHaveText([
        "Orders",
        "Conversion",
    ]);
});
