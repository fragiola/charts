import { expect, test } from "@playwright/test";
import { hoverPlot, openExample, part, styleOf } from "../helpers";

// range-area: one area from a base field to a value field, both edges drawn.

test("draws the band and both its edges, with no forced zero", async ({
    page,
}) => {
    const stage = await openExample(page, "range-area");
    await expect(part(stage, "area")).toHaveCount(1);
    await expect(part(stage, "line")).toHaveCount(2);
    const base = part(stage, "line", { "data-edge": "base" });
    await expect(base).toHaveCount(1);
    expect(await base.getAttribute("d")).toMatch(/C/);
    expect(await styleOf(base, "fill")).toBe("none");
    // the lower edge lies under the upper one: the band has height
    const top = await part(stage, "line").first().boundingBox();
    const bottom = await base.boundingBox();
    expect((bottom?.y ?? 0) + (bottom?.height ?? 0)).toBeGreaterThan(
        (top?.y ?? 0) + (top?.height ?? 0),
    );
    // the value axis spans the lows and the highs, below zero too
    const values = await part(stage, "axis", { "data-axis-id": "y" })
        .locator("text")
        .allTextContents();
    expect(values.some((value) => /^[-−]/.test(value))).toBe(true);
});

test("the tooltip reads the month, its high and its low", async ({ page }) => {
    const stage = await openExample(page, "range-area");
    await hoverPlot(page, stage);
    const tooltip = stage.getByTestId("tooltip");
    await expect(part(tooltip, "tooltip-title")).toHaveText(/^[A-Z][a-z]{2}$/);
    await expect(part(tooltip, "tooltip-value")).toHaveCount(2);
    await expect(
        part(tooltip, "tooltip-value", { "data-field": "base" }),
    ).toHaveText(/^[-−]?\d+$/);
});
