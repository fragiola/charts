import { expect, test } from "@playwright/test";
import { openExample, PLOT, part, pointIn } from "../helpers";

// selectable-bars: three bar series on a band axis, stacked or grouped by the axis' `barMode`.

const xOf = (page: import("@playwright/test").Locator) =>
    page.evaluate((element) => Number(element.getAttribute("x")));

test("stacks the three series on each month, and groups them side by side", async ({
    page,
}) => {
    const stage = await openExample(page, "selectable-bars");
    await expect(stage.locator(PLOT)).toHaveAccessibleName(
        "Revenue by month for the Core, Cloud and Support lines in 2025",
    );
    await expect(part(stage, "bar")).toHaveCount(36);
    const first = (seriesId: string) =>
        part(stage, "series", { "data-series-id": seriesId })
            .locator('[data-charts-part="bar"]')
            .first();
    // stacked: January's three bars share their x (polled: the bars are laid out a frame after
    // the chart is measured)
    await expect
        .poll(
            async () =>
                (await xOf(first("cloud"))) - (await xOf(first("core"))),
        )
        .toBe(0);
    const labels = await part(stage, "axis", { "data-axis-id": "month" })
        .locator("text")
        .allTextContents();
    expect(labels).toHaveLength(12);
    expect(labels[0]).toBe("Jan");

    await stage.getByRole("radio", { name: "Grouped" }).click();
    await expect(part(stage, "root")).toHaveAttribute(
        "data-bar-mode",
        "grouped",
    );
    await expect(part(stage, "bar")).toHaveCount(36);
    // polled: the attribute says the mode before the bars of the new layout are committed
    await expect
        .poll(
            async () =>
                (await xOf(first("cloud"))) - (await xOf(first("core"))),
        )
        .toBeGreaterThan(0);
});

test("a bar takes hover and selection as state, and the tooltip names it", async ({
    page,
}) => {
    const stage = await openExample(page, "selectable-bars");
    const bar = part(stage, "series", { "data-series-id": "core" })
        .locator('[data-charts-part="bar"]')
        .nth(5);
    const point = await pointIn(bar);
    await page.mouse.move(point.x - 3, point.y);
    await page.mouse.move(point.x, point.y, { steps: 3 });
    await expect(bar).toHaveAttribute("data-hovered", "");
    await expect(stage.getByTestId("tooltip")).toHaveText(
        /Core\s*Jun: \$[\d.]+k/,
    );
    await page.mouse.click(point.x, point.y);
    await expect(bar).toHaveAttribute("data-selected", "");
    await expect(part(stage, "bar", { "data-selected": "" })).toHaveCount(1);
});

test("the legend hides a product line", async ({ page }) => {
    const stage = await openExample(page, "selectable-bars");
    await stage.getByRole("button", { name: "Support" }).click();
    await expect(part(stage, "bar")).toHaveCount(24);
});
