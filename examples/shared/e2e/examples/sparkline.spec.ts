import { expect, test } from "@playwright/test";
import { openExample, PLOT, part } from "../helpers";

// sparkline: a line chart in each row of a table, no axis part, zero insets, described by its
// row's numbers.

test("draws a line in each row, with no axis, filling its cell's chart", async ({
    page,
}) => {
    const stage = await openExample(page, "sparkline");
    const rows = stage.locator("tbody tr");
    await expect(rows).toHaveCount(3);
    await expect(part(stage, "root")).toHaveCount(3);
    await expect(part(stage, "line")).toHaveCount(3);
    await expect(part(stage, "axis")).toHaveCount(0);
    await expect(part(stage, "gridline")).toHaveCount(0);
    for (const row of await rows.all()) {
        const line = await part(row, "line").boundingBox();
        const plot = await row.locator(PLOT).boundingBox();
        if (!line || !plot) throw new Error("no box");
        // zero insets: the line runs from the plot's start to its end
        expect(line.x).toBeLessThan(plot.x + 2);
        expect(line.x + line.width).toBeGreaterThan(plot.x + plot.width - 2);
    }
});

test("each plot is named by its row and described by the row's numbers", async ({
    page,
}) => {
    const stage = await openExample(page, "sparkline");
    const plot = stage.locator(PLOT).first();
    await expect(plot).toHaveAccessibleName(/^Lisbon/);
    await expect(plot).toHaveAccessibleDescription(
        /^[\d.]+ to [\d.]+, last [\d.]+$/,
    );
    const id = await plot.getAttribute("aria-describedby");
    await expect(stage.locator(`[id="${id}"]`)).toHaveRole("cell");
});
