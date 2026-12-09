import { expect, test } from "@playwright/test";
import { hoverPlot, openExample, part } from "../helpers";

// stacked-area: three area series piled over a time axis.

test("piles three areas and labels the totals compactly", async ({ page }) => {
    const stage = await openExample(page, "stacked-area");
    await expect(part(stage, "area")).toHaveCount(3);
    const values = await part(stage, "axis", { "data-axis-id": "y" })
        .locator("text")
        .allTextContents();
    // the axis reaches the stack's total, in compact notation
    expect(values.some((value) => /K$/.test(value))).toBe(true);
    // the legend reads in the pile's order, top first
    await expect(
        stage.getByRole("group", { name: "Plans" }).getByRole("button"),
    ).toHaveText(["Business", "Team", "Free"]);
});

test("the tooltip reads every plan at the pointer's week", async ({ page }) => {
    const stage = await openExample(page, "stacked-area");
    await hoverPlot(page, stage);
    const tooltip = stage.getByTestId("tooltip");
    await expect(part(tooltip, "tooltip-label")).toHaveCount(3);
    await expect(part(tooltip, "tooltip-title")).toHaveText(/2025/);
});
