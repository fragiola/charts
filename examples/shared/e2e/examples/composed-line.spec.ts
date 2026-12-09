import { expect, test } from "@playwright/test";
import { hoverPlot, openExample, PLOT, part, pointIn } from "../helpers";

// composed-line: two daily series in SVG, with the app's labels on every part.

test("draws two lines and the app's labels on the axes and the legend", async ({
    page,
}) => {
    const stage = await openExample(page, "composed-line");
    await expect(stage.locator(PLOT)).toHaveAccessibleName(
        "Daily output of the solar and wind farms in 2025",
    );
    await expect(part(stage, "line")).toHaveCount(2);
    for (const line of await part(stage, "line").all()) {
        expect((await line.getAttribute("d"))?.length).toBeGreaterThan(100);
    }
    // a time axis' ticks are formatted by the app, at the axis' interval: months
    const months = await part(stage, "axis", { "data-axis-id": "day" })
        .locator("text")
        .allTextContents();
    expect(months.slice(0, 3)).toEqual(["Jan", "Feb", "Mar"]);
    // (a line has no box of its own: it is counted, not seen)
    expect(await part(stage, "gridline").count()).toBeGreaterThan(3);
    await expect(
        stage.getByRole("group", { name: "Series" }).getByRole("button"),
    ).toHaveText(["Solar", "Wind"]);
});

test("the pointer shows a crosshair and a tooltip in the app's words", async ({
    page,
}) => {
    const stage = await openExample(page, "composed-line");
    await expect(part(stage, "tooltip")).toHaveCount(0);
    await hoverPlot(page, stage);
    await expect(part(stage, "crosshair-line")).toHaveCount(1);
    await expect(part(stage, "crosshair-marker")).toBeVisible();
    const tooltip = stage.getByTestId("tooltip");
    await expect(tooltip).toContainText(/Solar|Wind/);
    await expect(tooltip).toContainText(/[A-Z][a-z]{2} \d{1,2}, 2025/);
    await expect(tooltip).toContainText(/[\d.]+ MWh/);
    // it leaves with the pointer
    await page.mouse.move(2, 2);
    await expect(part(stage, "tooltip")).toHaveCount(0);
});

test("the legend hides and shows a series", async ({ page }) => {
    const stage = await openExample(page, "composed-line");
    const wind = stage.getByRole("button", { name: "Wind" });
    await expect(wind).toHaveAttribute("aria-pressed", "true");
    await wind.click();
    await expect(wind).toHaveAttribute("aria-pressed", "false");
    await expect(wind).toHaveAttribute("data-hidden", "");
    await expect(part(stage, "line")).toHaveCount(1);
    await expect(
        part(stage, "series", { "data-series-id": "solar" }),
    ).toHaveCount(1);
    await wind.click();
    await expect(part(stage, "line")).toHaveCount(2);
});

test("the wheel zooms the time axis, and a double click shows the year again", async ({
    page,
}) => {
    const stage = await openExample(page, "composed-line");
    const root = part(stage, "root");
    await expect(root).not.toHaveAttribute("data-zoomed");
    const point = await pointIn(stage.locator(PLOT));
    await page.mouse.move(point.x, point.y);
    await page.mouse.wheel(0, -600);
    await expect(root).toHaveAttribute("data-zoomed", "");
    await page.mouse.dblclick(point.x, point.y);
    await expect(root).not.toHaveAttribute("data-zoomed");
});
