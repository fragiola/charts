import { expect, test } from "@playwright/test";
import { hoverPlot, openExample, PLOT, part, pointIn } from "../helpers";

// time-lines: two series over dates, with the default legend and an axis-scoped tooltip.

test("infers a time axis and names the series by their fields", async ({
    page,
}) => {
    const stage = await openExample(page, "time-lines");
    await expect(part(stage, "line")).toHaveCount(2);
    const labels = await part(stage, "axis", { "data-axis-id": "x" })
        .locator("text")
        .allTextContents();
    expect(labels.length).toBeGreaterThan(2);
    // days of the quarter, a month named where it starts
    expect(labels.some((label) => /Jan|Feb|Mar/.test(label))).toBe(true);
    for (const label of labels) expect(label).not.toMatch(/^\d{6,}$/);
    await expect(
        stage.getByRole("group", { name: "Series" }).getByRole("button"),
    ).toHaveText(["Solar", "Wind"]);
});

test("the tooltip and the crosshair show both series at the pointer's day", async ({
    page,
}) => {
    const stage = await openExample(page, "time-lines");
    await hoverPlot(page, stage);
    const tooltip = stage.getByTestId("tooltip");
    await expect(part(tooltip, "tooltip-title")).toHaveText(
        /(Jan|Feb|Mar) \d{1,2}, 2025/,
    );
    await expect(part(tooltip, "tooltip-label")).toHaveText(["Solar", "Wind"]);
    await expect(part(tooltip, "tooltip-value")).toHaveText([
        /^[\d.]+$/,
        /^[\d.]+$/,
    ]);
    await expect(part(stage, "crosshair-marker")).toHaveCount(2);
});

test("the legend hides a series, and the wheel zooms the days", async ({
    page,
}) => {
    const stage = await openExample(page, "time-lines");
    const wind = stage.getByRole("button", { name: "Wind" });
    await wind.click();
    await expect(wind).toHaveAttribute("aria-pressed", "false");
    await expect(part(stage, "line")).toHaveCount(1);
    await wind.click();
    await expect(part(stage, "line")).toHaveCount(2);

    const root = part(stage, "root");
    const point = await pointIn(stage.locator(PLOT));
    await page.mouse.move(point.x, point.y);
    await page.mouse.wheel(0, -600);
    await expect(root).toHaveAttribute("data-zoomed", "");
    await page.mouse.dblclick(point.x, point.y);
    await expect(root).not.toHaveAttribute("data-zoomed");
});
