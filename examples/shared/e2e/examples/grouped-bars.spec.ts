import { expect, test } from "@playwright/test";
import { hoverPlot, openExample, part } from "../helpers";

// grouped-bars: three bar series side by side in each band.

const box = async (locator: import("@playwright/test").Locator) => {
    const found = await locator.boundingBox();
    if (!found) throw new Error("no bounding box");
    return found;
};

test("puts the three series side by side in each quarter", async ({ page }) => {
    const stage = await openExample(page, "grouped-bars");
    await expect(part(stage, "bar")).toHaveCount(12);
    const first = (seriesId: string) =>
        part(stage, "series", { "data-series-id": seriesId })
            .locator('[data-charts-part="bar"]')
            .first();
    const core = await box(first("Core"));
    const cloud = await box(first("Cloud"));
    const support = await box(first("Support"));
    expect(cloud.x).toBeGreaterThanOrEqual(core.x + core.width - 1);
    expect(support.x).toBeGreaterThanOrEqual(cloud.x + cloud.width - 1);
    // bars are measured from zero: they share their base
    expect(core.y + core.height).toBeCloseTo(cloud.y + cloud.height, 0);
    await expect(
        part(stage, "axis", { "data-axis-id": "x" }).locator("text"),
    ).toHaveText(["Q1", "Q2", "Q3", "Q4"]);
});

test("the tooltip lists the quarter's three bars", async ({ page }) => {
    const stage = await openExample(page, "grouped-bars");
    await hoverPlot(page, stage, 0.2, 0.6);
    const tooltip = stage.getByTestId("tooltip");
    await expect(part(tooltip, "tooltip-title")).toHaveText("Q1");
    await expect(part(tooltip, "tooltip-label")).toHaveText([
        "Core",
        "Cloud",
        "Support",
    ]);
    await expect(part(tooltip, "tooltip-value")).toHaveText([
        "120",
        "64",
        "38",
    ]);
});
