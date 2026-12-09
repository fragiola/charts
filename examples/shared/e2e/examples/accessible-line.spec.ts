import { expect, test } from "@playwright/test";
import { openExample, PLOT, part } from "../helpers";

// accessible-line: the keyboard, the announcements in the app's words, the keys' help and the
// data table.

const SENTENCE =
    /^(Lisbon|Porto), [A-Z][a-z]{2} \d{1,2}, 2025: -?[\d.]+ degrees\. Point \d+ of 365\.$/;

test("the plot is one named, described tab stop", async ({ page }) => {
    const stage = await openExample(page, "accessible-line");
    const plot = stage.locator(PLOT);
    await expect(plot).toHaveAccessibleName(
        "Daily mean temperature, Lisbon and Porto, 2025",
    );
    await expect(plot).toHaveAccessibleDescription(
        /Daily mean temperature in Lisbon and Porto through 2025/,
    );
    await expect(plot).toHaveAttribute("aria-roledescription", "line chart");
    await expect(plot).toHaveRole("group");
    await page.keyboard.press("Tab");
    await expect(plot).toBeFocused();
    // the live region is there, empty, before anything is said
    await expect(page.getByTestId("live-region")).toHaveAttribute(
        "role",
        "status",
    );
    await expect(page.getByTestId("live-region")).toHaveText("");
});

test("arrows walk the points and the series, announced in the app's sentence", async ({
    page,
}) => {
    const stage = await openExample(page, "accessible-line");
    const region = page.getByTestId("live-region");
    const indicator = page.getByTestId("focus-indicator");
    await page.keyboard.press("Tab");
    await expect(indicator).toHaveCount(0);
    await page.keyboard.press("ArrowRight");
    await expect(indicator).toBeVisible();
    await expect(region).toHaveText(SENTENCE);
    await expect(region).toHaveText(/^Lisbon, .*Point 1 of 365\.$/);
    await page.keyboard.press("ArrowRight");
    await expect(region).toHaveText(/^Lisbon, .*Point 2 of 365\.$/);
    await page.keyboard.press("ArrowDown");
    await expect(region).toHaveText(/^Porto, .*Point 2 of 365\.$/);
    await page.keyboard.press("End");
    await expect(region).toHaveText(
        /^Porto, Dec 31, 2025: .*Point 365 of 365\.$/,
    );
    await expect(stage.locator(PLOT)).toBeFocused();
});

test("Enter selects the focused point, + zooms around it, Escape leaves", async ({
    page,
}) => {
    const stage = await openExample(page, "accessible-line");
    const region = page.getByTestId("live-region");
    await stage.locator(PLOT).focus();
    await page.keyboard.press("PageDown");
    await page.keyboard.press("Enter");
    await expect(region).toHaveText(/^Selected Lisbon, .+\. 1 selected\.$/);
    await expect(part(stage, "point")).toHaveCount(1);
    await page.keyboard.press("+");
    await expect(region).toHaveText(
        /^Showing [A-Z][a-z]{2} \d{1,2}, 2025 to [A-Z][a-z]{2} \d{1,2}, 2025\.$/,
    );
    await expect(part(stage, "root")).toHaveAttribute("data-zoomed", "");
    await page.keyboard.press("Escape");
    await expect(region).toHaveText("Left the points.");
    await expect(page.getByTestId("focus-indicator")).toHaveCount(0);
});

test("the keys' help lists the engine's keymap in the app's words", async ({
    page,
}) => {
    const stage = await openExample(page, "accessible-line");
    const help = stage.getByTestId("keys-help");
    await help.locator("summary").click();
    const rows = help.locator("dl > div");
    await expect(rows.filter({ hasText: "Next point" })).toContainText("→");
    await expect(rows.filter({ hasText: "Zoom out" })).toContainText("-");
    await expect(
        rows.filter({ hasText: "Clear the brush, then the focus" }),
    ).toContainText("Esc");
    // every action of a cartesian chart's keymap has its words
    await expect(rows).toHaveCount(15);
});

test("the data table gives every point, a few rows at a time", async ({
    page,
}) => {
    const stage = await openExample(page, "accessible-line");
    const toggle = stage.getByRole("button", { name: "Show data table" });
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await toggle.click();
    const region = stage.getByRole("region", {
        name: "Lisbon, daily mean temperature, every day of 2025",
    });
    await expect(region).toBeVisible();
    const table = region.getByRole("table");
    // the real size, header row included; only the rows in view are in the DOM
    await expect(table).toHaveAttribute("aria-rowcount", "366");
    await expect(
        region.getByRole("columnheader").filter({ hasText: /.+/ }),
    ).toHaveText(["Day", "Mean temperature"]);
    const rows = part(region, "data-table-row");
    expect(await rows.count()).toBeLessThan(60);
    await expect(rows.first()).toHaveText(/Jan 1, 2025\s*-?[\d.]+ °C/);

    await stage.getByRole("radio", { name: "Porto" }).click();
    await expect(
        stage.getByRole("region", {
            name: "Porto, daily mean temperature, every day of 2025",
        }),
    ).toBeVisible();
    await stage.getByRole("button", { name: "Hide data table" }).click();
    await expect(stage.getByRole("region")).toHaveCount(0);
});
