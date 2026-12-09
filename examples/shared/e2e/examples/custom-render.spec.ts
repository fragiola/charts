import { expect, test } from "@playwright/test";
import { hoverPlot, openExample, PLOT, part } from "../helpers";

// custom-render: the five ways to make a part yours, each seen in the DOM it produces.

test("the ticks are the app's elements, and a month's first day is marked", async ({
    page,
}) => {
    const stage = await openExample(page, "custom-render");
    await expect(stage.locator(PLOT)).toHaveAccessibleName(
        "Daily output of the solar and wind farms in 2025",
    );
    await expect(part(stage, "line")).toHaveCount(2);
    // the value ticks draw a pill (a rect) behind their label
    const output = part(stage, "axis", { "data-axis-id": "output" });
    expect(await output.locator("rect").count()).toBeGreaterThan(2);
    // the whole year shows a tick per month: each is a month's first day
    const day = part(stage, "axis", { "data-axis-id": "day" });
    expect(await day.locator("[data-month-start]").count()).toBeGreaterThan(3);
});

test("the tooltip is the app's element, and the readout follows the hover", async ({
    page,
}) => {
    const stage = await openExample(page, "custom-render");
    const readout = stage.getByTestId("readout");
    await expect(readout).toHaveText("Hover the chart");
    await hoverPlot(page, stage);
    const tooltip = stage.getByTestId("tooltip");
    await expect(tooltip).toBeVisible();
    // `render` replaced the element; the part's attributes are still on it
    expect(await tooltip.evaluate((element) => element.tagName)).toBe("ASIDE");
    await expect(tooltip).toHaveAttribute("data-charts-part", "tooltip");
    await expect(readout).toHaveText(
        /^(Solar|Wind) on [A-Z][a-z]{2} \d{1,2}, 2025: [\d.,]+ MWh$/,
    );
    await page.mouse.move(2, 2);
    await expect(readout).toHaveText("Hover the chart");
});

test("the app's own switches toggle the series through the legend hook", async ({
    page,
}) => {
    const stage = await openExample(page, "custom-render");
    const wind = stage
        .getByRole("group", { name: "Series" })
        .getByRole("button", { name: /Wind/ });
    await expect(wind).toHaveAttribute("aria-pressed", "true");
    await expect(wind).toContainText("on");
    await wind.click();
    await expect(wind).toHaveAttribute("aria-pressed", "false");
    await expect(wind).toContainText("off");
    await expect(part(stage, "line")).toHaveCount(1);
    await wind.click();
    await expect(part(stage, "line")).toHaveCount(2);
});
