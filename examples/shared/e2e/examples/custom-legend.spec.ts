import { expect, test } from "@playwright/test";
import { hoverPlot, openExample, PLOT, part } from "../helpers";

// custom-legend: a legend beside the plot with the value at the pointer and "only this one".

test("the legend lists the plans, and shows each one's value at the pointer", async ({
    page,
}) => {
    const stage = await openExample(page, "custom-legend");
    await expect(stage.locator(PLOT)).toHaveAccessibleName(
        "Active users per week on the Free, Team and Business plans",
    );
    const legend = stage.getByRole("group", { name: "Plans" });
    const items = legend.locator('[data-charts-part="legend-item"]');
    await expect(items).toHaveCount(3);
    await expect(items.first()).toContainText("Free");
    await expect(items.first()).toContainText("–");
    await hoverPlot(page, stage);
    for (const item of await items.all()) {
        await expect(item).toContainText(/\d/);
    }
});

test("Only shows one plan as one step, and Show all brings the others back", async ({
    page,
}) => {
    const stage = await openExample(page, "custom-legend");
    await expect(part(stage, "line")).toHaveCount(3);
    await stage.getByRole("button", { name: "Show only Team" }).click();
    await expect(part(stage, "line")).toHaveCount(1);
    await expect(
        part(stage, "series", { "data-series-id": "Team" }),
    ).toHaveCount(1);
    const free = stage
        .getByRole("group", { name: "Plans" })
        .locator('[data-charts-part="legend-item"]')
        .first();
    await expect(free).toHaveAttribute("aria-pressed", "false");
    await stage.getByRole("button", { name: "Show all" }).click();
    await expect(part(stage, "line")).toHaveCount(3);
    await expect(free).toHaveAttribute("aria-pressed", "true");
});

test("an entry toggles its plan", async ({ page }) => {
    const stage = await openExample(page, "custom-legend");
    const business = stage
        .getByRole("group", { name: "Plans" })
        .locator('[data-charts-part="legend-item"]')
        .nth(2);
    await business.click();
    await expect(business).toHaveAttribute("data-hidden", "");
    await expect(part(stage, "line")).toHaveCount(2);
});
