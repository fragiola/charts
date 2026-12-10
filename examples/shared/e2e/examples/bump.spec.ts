import { expect, test } from "@playwright/test";
import { openExample, PLOT, part, pointIn } from "../helpers";

// bump: ranks from rankColumns as lines with points on a reversed axis.

test("draws a line and a point per year for each city, rank 1 at the top", async ({
    page,
}) => {
    const stage = await openExample(page, "bump");
    await expect(part(stage, "line")).toHaveCount(5);
    await expect(part(stage, "point")).toHaveCount(35);
    const labels = part(stage, "axis", { "data-axis-id": "rank" }).locator(
        "text",
    );
    await expect(labels).toHaveText(["1", "2", "3", "4", "5"]);
    const one = await labels.first().boundingBox();
    const five = await labels.last().boundingBox();
    if (!one || !five) throw new Error("no tick labels");
    // reversed: rank 1 above rank 5
    expect(one.y).toBeLessThan(five.y);
    // Barcelona is first in 2019: its first point is the highest of the year
    const first = await pointIn(
        part(stage, "series", { "data-series-id": "Barcelona" })
            .locator('[data-charts-part="point"]')
            .first(),
    );
    const porto = await pointIn(
        part(stage, "series", { "data-series-id": "Porto" })
            .locator('[data-charts-part="point"]')
            .first(),
    );
    expect(first.y).toBeLessThan(porto.y);
});

test("a point's tooltip reads its rank and the visitors it was ranked by", async ({
    page,
}) => {
    const stage = await openExample(page, "bump");
    const point = part(stage, "series", { "data-series-id": "Madrid" })
        .locator('[data-charts-part="point"]')
        .last();
    const centre = await pointIn(point);
    await page.mouse.move(centre.x - 3, centre.y);
    await page.mouse.move(centre.x, centre.y, { steps: 3 });
    const tooltip = stage.getByTestId("tooltip");
    await expect(part(tooltip, "tooltip-label")).toHaveText("Madrid");
    await expect(part(tooltip, "tooltip-title")).toHaveText("2025");
    await expect(part(tooltip, "tooltip-value")).toHaveText(["1", "9"]);
    await expect(
        part(tooltip, "tooltip-value", { "data-field": "value" }),
    ).toHaveText("9");
});

test("the keys walk a city's ranks", async ({ page }) => {
    const stage = await openExample(page, "bump");
    await stage.locator(PLOT).focus();
    await page.keyboard.press("ArrowRight");
    await expect(
        part(stage, "focus-indicator", { "data-level": "series" }),
    ).toBeAttached();
    await page.keyboard.press("Enter");
    await expect(
        part(stage, "focus-indicator", { "data-level": "point" }),
    ).toBeAttached();
});
