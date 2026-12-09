import { expect, test } from "@playwright/test";
import { openExample, PLOT, part, pointIn } from "../helpers";

// synced-charts: three charts of different sizes sharing a crosshair and a zoom, by value.

test("hovering one chart puts a crosshair on the same day in the others", async ({
    page,
}) => {
    const stage = await openExample(page, "synced-charts");
    const charts = ["solar", "wind", "lisbon"].map((id) =>
        stage.getByTestId(`chart-${id}`),
    );
    for (const chart of charts) {
        await expect(chart.locator(PLOT)).toHaveAccessibleName(/.+/);
        await expect(part(chart, "crosshair-line")).toHaveCount(0);
    }
    const [solar] = charts;
    if (!solar) throw new Error("no chart");
    const point = await pointIn(solar.locator(PLOT), 0.5, 0.5);
    await page.mouse.move(point.x - 4, point.y - 4);
    await page.mouse.move(point.x, point.y, { steps: 3 });
    for (const chart of charts) {
        await expect(part(chart, "crosshair-line")).toHaveCount(1);
    }
    // the same day in each tooltip: each chart found it on its own axis
    const day = /[A-Z][a-z]{2} \d{1,2}, 2025/;
    const said = await stage.getByTestId("tooltip-solar").textContent();
    const shared = day.exec(said ?? "")?.[0];
    expect(shared).toBeTruthy();
    await expect(stage.getByTestId("tooltip-wind")).toContainText(shared ?? "");
    await expect(stage.getByTestId("tooltip-lisbon")).toContainText(
        shared ?? "",
    );
    await page.mouse.move(2, 2);
    for (const chart of charts) {
        await expect(part(chart, "crosshair-line")).toHaveCount(0);
    }
});

test("zooming one chart zooms the others, and a double click resets them all", async ({
    page,
}) => {
    const stage = await openExample(page, "synced-charts");
    const roots = ["solar", "wind", "lisbon"].map((id) =>
        stage.getByTestId(`chart-${id}`),
    );
    const wind = roots[1];
    if (!wind) throw new Error("no chart");
    const point = await pointIn(wind.locator(PLOT));
    await page.mouse.move(point.x, point.y);
    await page.mouse.wheel(0, -600);
    for (const root of roots) {
        await expect(root).toHaveAttribute("data-zoomed", "");
    }
    await page.mouse.dblclick(point.x, point.y);
    for (const root of roots) {
        await expect(root).not.toHaveAttribute("data-zoomed");
    }
});
