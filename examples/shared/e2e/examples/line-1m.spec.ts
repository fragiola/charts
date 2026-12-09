import { expect, test } from "@playwright/test";
import { hoverPlot, openExample, PLOT, part, pointIn } from "../helpers";

// line-1m: a million points as two SVG paths, drawn with no more points than pixels.

const drawn = (stage: import("@playwright/test").Locator) =>
    stage
        .getByTestId("drawn")
        .evaluate((element) => Number(element.getAttribute("data-drawn")));

test("two paths draw a million points with a few thousand", async ({
    page,
}) => {
    const stage = await openExample(page, "line-1m");
    await expect(stage.locator(PLOT)).toHaveAccessibleName(
        "Readings of the North and South sensors, one a minute",
    );
    await expect(part(stage, "line")).toHaveCount(2);
    await expect(stage.getByTestId("drawn")).toContainText("of 1,000,000");
    const points = await drawn(stage);
    expect(points).toBeGreaterThan(100);
    // far fewer than the data: what is drawn follows the plot's width
    expect(points * 20).toBeLessThan(1_000_000);
    // no element per point
    await expect(part(stage, "point")).toHaveCount(0);
});

test("the pointer finds a reading among the million, and the wheel zooms into them", async ({
    page,
}) => {
    const stage = await openExample(page, "line-1m");
    await hoverPlot(page, stage);
    await expect(part(stage, "crosshair-marker")).toBeVisible();
    await expect(stage.getByTestId("tooltip")).toContainText(/North|South/);
    const point = await pointIn(stage.locator(PLOT));
    await page.mouse.wheel(0, -600);
    await expect(part(stage, "root")).toHaveAttribute("data-zoomed", "");
    await expect(part(stage, "line")).toHaveCount(2);
    await page.mouse.dblclick(point.x, point.y);
    await expect(part(stage, "root")).not.toHaveAttribute("data-zoomed");
});

test("the legend hides a sensor: the count of drawn points drops", async ({
    page,
}) => {
    const stage = await openExample(page, "line-1m");
    const all = await drawn(stage);
    await stage
        .getByRole("group", { name: "Sensors" })
        .getByRole("button")
        .first()
        .click();
    await expect(part(stage, "line")).toHaveCount(1);
    await expect.poll(() => drawn(stage)).toBeLessThan(all);
});
