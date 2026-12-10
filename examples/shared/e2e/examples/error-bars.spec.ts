import { expect, test } from "@playwright/test";
import { hoverPlot, openExample, part } from "../helpers";

// error-bars: a band behind, bars for the means and capped rules for each month's range.

test("draws the band, a bar and a capped rule per month", async ({ page }) => {
    const stage = await openExample(page, "error-bars");
    await expect(part(stage, "area")).toHaveCount(1);
    await expect(part(stage, "bar")).toHaveCount(6);
    const rules = part(stage, "rule");
    await expect(rules).toHaveCount(6);
    // a cap across each end: the path has three strokes
    expect(
        ((await rules.first().getAttribute("d")) ?? "").match(/M/g),
    ).toHaveLength(3);
    // each rule stands at the middle of its month's bar
    const bar = await part(stage, "bar").first().boundingBox();
    const rule = await rules.first().boundingBox();
    expect(
        Math.abs(
            (bar?.x ?? 0) +
                (bar?.width ?? 0) / 2 -
                (rule?.x ?? 0) -
                (rule?.width ?? 0) / 2,
        ),
    ).toBeLessThan(1);
});

test("the tooltip lists every series at the month", async ({ page }) => {
    const stage = await openExample(page, "error-bars");
    await hoverPlot(page, stage, 0.08, 0.5);
    const tooltip = stage.getByTestId("tooltip");
    await expect(part(tooltip, "tooltip-title")).toHaveText("Jan");
    // the band and the range write their base as a second value
    await expect(
        part(tooltip, "tooltip-value", { "data-field": "base" }),
    ).toHaveCount(2);
    await expect(part(tooltip, "tooltip-value")).toHaveCount(5);
});
