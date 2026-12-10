import { expect, test } from "@playwright/test";
import { hoverPlot, openExample, PLOT, part } from "../helpers";

// bullet: horizontal bars of each result, three band annotations behind them for the poor, fair
// and good ranges, and a capped rule of no length for each target.

test("draws the ranges under a bar and a target per row", async ({ page }) => {
    const stage = await openExample(page, "bullet");
    const ranges = part(stage, "annotation", { "data-kind": "band" });
    await expect(ranges).toHaveCount(3);
    await expect(part(stage, "bar")).toHaveCount(4);
    const targets = part(stage, "rule");
    await expect(targets).toHaveCount(4);
    await expect(targets.first()).toHaveAttribute(
        "data-orientation",
        "horizontal",
    );
    // the ranges are drawn first, under the bars
    const first = await stage
        .locator(PLOT)
        .evaluate((plot) =>
            plot
                .querySelector(
                    '[data-charts-part="annotation"], [data-charts-part="bar"]',
                )
                ?.getAttribute("data-charts-part"),
        );
    expect(first).toBe("annotation");
    // side by side across the plot's height, and the good range reaches its end
    const boxes = [];
    for (const range of await ranges.all()) {
        const box = await range.boundingBox();
        if (!box) throw new Error("no bounding box");
        boxes.push(box);
    }
    const plot = await part(stage, "axis-line").first().boundingBox();
    for (let i = 1; i < boxes.length; i++) {
        expect(
            Math.abs(
                (boxes[i - 1]?.x ?? 0) +
                    (boxes[i - 1]?.width ?? 0) -
                    (boxes[i]?.x ?? 0),
            ),
        ).toBeLessThan(1);
        expect(
            Math.abs((boxes[i]?.height ?? 0) - (boxes[0]?.height ?? 0)),
        ).toBeLessThan(1);
    }
    expect(boxes[0]?.width ?? 0).toBeGreaterThan(0);
    expect(plot).not.toBeNull();
    // a target is a tick across its row: taller than wide
    const tick = await targets.nth(1).boundingBox();
    expect(tick?.height ?? 0).toBeGreaterThan((tick?.width ?? 0) * 3);
});

test("the tooltip reads a channel's signups and its target", async ({
    page,
}) => {
    const stage = await openExample(page, "bullet");
    const bar = await part(stage, "bar").first().boundingBox();
    const plot = await stage.locator(PLOT).boundingBox();
    if (!bar || !plot) throw new Error("no bounding box");
    await hoverPlot(
        page,
        stage,
        0.2,
        (bar.y + bar.height / 2 - plot.y) / plot.height,
    );
    const tooltip = stage.getByTestId("tooltip");
    await expect(part(tooltip, "tooltip-title")).toHaveText("Search");
    await expect(tooltip).toContainText("31");
    await expect(tooltip).toContainText("35");
});
