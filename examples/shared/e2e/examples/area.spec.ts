import { expect, test } from "@playwright/test";
import { hoverPlot, openExample, part, styleOf } from "../helpers";

// area: one area series over month names, the fill and its edge.

test("draws the fill and its top edge, smoothed, from zero", async ({
    page,
}) => {
    const stage = await openExample(page, "area");
    await expect(part(stage, "area")).toHaveCount(1);
    await expect(part(stage, "line")).toHaveCount(1);
    // a monotone curve is drawn with cubic segments
    expect(await part(stage, "line").getAttribute("d")).toMatch(/C/);
    expect(await styleOf(part(stage, "line"), "fill")).toBe("none");
    expect(await styleOf(part(stage, "area"), "fill")).not.toBe("none");
    const values = await part(stage, "axis", { "data-axis-id": "y" })
        .locator("text")
        .allTextContents();
    expect(values[0] === "0" || values.at(-1) === "0").toBe(true);
});

test("the tooltip reads the month under the pointer", async ({ page }) => {
    const stage = await openExample(page, "area");
    await hoverPlot(page, stage);
    const tooltip = stage.getByTestId("tooltip");
    await expect(part(tooltip, "tooltip-title")).toHaveText(/^[A-Z][a-z]{2}$/);
    await expect(part(tooltip, "tooltip-value")).toHaveText(/^\d+$/);
});
