import { expect, test } from "@playwright/test";
import { openExample, part } from "../helpers";

// stacked-bars: three bar series in one pile per band.

const box = async (locator: import("@playwright/test").Locator) => {
    const found = await locator.boundingBox();
    if (!found) throw new Error("no bounding box");
    return found;
};

test("piles the three series in each quarter", async ({ page }) => {
    const stage = await openExample(page, "stacked-bars");
    await expect(part(stage, "bar")).toHaveCount(12);
    const first = (seriesId: string) =>
        part(stage, "series", { "data-series-id": seriesId })
            .locator('[data-charts-part="bar"]')
            .first();
    const core = await box(first("Core"));
    const cloud = await box(first("Cloud"));
    const support = await box(first("Support"));
    expect(cloud.x).toBeCloseTo(core.x, 0);
    // each layer ends where the one under it starts
    expect(cloud.y + cloud.height).toBeCloseTo(core.y, 0);
    expect(support.y + support.height).toBeCloseTo(cloud.y, 0);
});

test("hiding a series in the legend closes the pile", async ({ page }) => {
    const stage = await openExample(page, "stacked-bars");
    const first = (seriesId: string) =>
        part(stage, "series", { "data-series-id": seriesId })
            .locator('[data-charts-part="bar"]')
            .first();
    const before = await box(first("Core"));
    await stage.getByRole("button", { name: "Core" }).click();
    await expect(part(stage, "bar")).toHaveCount(8);
    await expect
        .poll(async () => {
            const cloud = await box(first("Cloud"));
            return Math.abs(cloud.y + cloud.height - before.y - before.height);
        })
        .toBeLessThan(1);
});
