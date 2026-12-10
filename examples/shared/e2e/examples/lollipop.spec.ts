import { expect, test } from "@playwright/test";
import { hoverPlot, openExample, part, styleOf } from "../helpers";

// lollipop: a rule series from zero to each value, with a head at the value end.

test("draws a stick and a head per row, standing from zero", async ({
    page,
}) => {
    const stage = await openExample(page, "lollipop");
    const rules = part(stage, "rule");
    await expect(rules).toHaveCount(6);
    await expect(part(stage, "point")).toHaveCount(6);
    await expect(rules.first()).toHaveAttribute("data-orientation", "vertical");
    expect(await styleOf(rules.first(), "fill")).toBe("none");
    // every stick starts at the same baseline: their bottoms line up
    const first = await rules.first().boundingBox();
    const last = await rules.last().boundingBox();
    expect(
        Math.abs(
            (first?.y ?? 0) +
                (first?.height ?? 0) -
                (last?.y ?? 0) -
                (last?.height ?? 0),
        ),
    ).toBeLessThan(1);
    // the rows are sorted down: the first stick is the tallest
    expect(first?.height ?? 0).toBeGreaterThan(last?.height ?? 0);
});

test("the tooltip reads the language and its share", async ({ page }) => {
    const stage = await openExample(page, "lollipop");
    await hoverPlot(page, stage, 0.1, 0.5);
    const tooltip = stage.getByTestId("tooltip");
    await expect(part(tooltip, "tooltip-title")).toHaveText("TypeScript");
    await expect(part(tooltip, "tooltip-value")).toHaveText("38");
});
