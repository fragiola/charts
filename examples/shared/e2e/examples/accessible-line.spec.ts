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

const SUMMARY =
    /^(Lisbon|Porto), series [12] of 2: 365 points, Jan 1, 2025 to Dec 31, 2025, from -?[\d.]+ degrees to -?[\d.]+ degrees\.$/;

test("arrows walk the series, Enter opens one, arrows walk its points, in the app's sentences", async ({
    page,
}) => {
    const stage = await openExample(page, "accessible-line");
    const region = page.getByTestId("live-region");
    const indicator = page.getByTestId("focus-indicator");
    await page.keyboard.press("Tab");
    await expect(indicator).toHaveCount(0);
    // the series level: a summary of each
    await page.keyboard.press("ArrowRight");
    await expect(indicator).toBeVisible();
    await expect(indicator).toHaveAttribute("data-level", "series");
    await expect(region).toHaveText(SUMMARY);
    await expect(region).toHaveText(/^Lisbon, series 1 of 2: /);
    await page.keyboard.press("ArrowRight");
    await expect(region).toHaveText(/^Porto, series 2 of 2: /);
    await page.keyboard.press("ArrowLeft");
    await expect(region).toHaveText(/^Lisbon, series 1 of 2: /);
    // the point level
    await page.keyboard.press("Enter");
    await expect(indicator).toHaveAttribute("data-level", "point");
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

test("Enter selects the focused point, + zooms around it, Escape goes back up, level by level", async ({
    page,
}) => {
    const stage = await openExample(page, "accessible-line");
    const region = page.getByTestId("live-region");
    const indicator = page.getByTestId("focus-indicator");
    await stage.locator(PLOT).focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await expect(region).toHaveText(/Point 1 of 365\.$/);
    await page.keyboard.press("PageDown");
    await expect(region).not.toHaveText(/Point 1 of 365\.$/);
    await page.keyboard.press("Enter");
    await expect(region).toHaveText(/^Selected Lisbon, .+\. 1 selected\.$/);
    await expect(part(stage, "point")).toHaveCount(1);
    await page.keyboard.press("+");
    await expect(region).toHaveText(
        /^Showing [A-Z][a-z]{2} \d{1,2}, 2025 to [A-Z][a-z]{2} \d{1,2}, 2025\.$/,
    );
    await expect(part(stage, "root")).toHaveAttribute("data-zoomed", "");
    // out of the points, to the series; then out of the series, to the chart
    await page.keyboard.press("Escape");
    await expect(region).toHaveText(/^Lisbon, series 1 of 2: /);
    await expect(indicator).toHaveAttribute("data-level", "series");
    await page.keyboard.press("Escape");
    await expect(region).toHaveText("Back on the chart.");
    await expect(indicator).toHaveCount(0);
    await expect(stage.locator(PLOT)).toBeFocused();
});

test("the keys' help lists the engine's keymap in the app's words, and ? says it", async ({
    page,
}) => {
    const stage = await openExample(page, "accessible-line");
    const help = stage.getByTestId("keys-help");
    await help.locator("summary").click();
    const rows = help.locator("dl > div");
    await expect(
        rows.filter({ hasText: "Next series, or next point" }),
    ).toContainText("→");
    await expect(rows.filter({ hasText: "Zoom out" })).toContainText("-");
    await expect(
        rows.filter({ hasText: "Clear the brush, then go back up a level" }),
    ).toContainText("Esc");
    await expect(
        rows.filter({ hasText: "Last point of the series" }),
    ).toContainText("Ctrl+End");
    // every action of a cartesian chart's keymap has its words
    await expect(rows).toHaveCount(18);
    await stage.locator(PLOT).focus();
    await page.keyboard.press("?");
    await expect(page.getByTestId("live-region")).toHaveText(
        /Say these keys\.$/,
    );
});

test("the summary is the app's words over the chart's own data", async ({
    page,
}) => {
    const stage = await openExample(page, "accessible-line");
    const plot = stage.locator(PLOT);
    // counts and extents come from the chart; the sentence is the example's
    await expect(plot).toHaveAccessibleDescription(
        /2 lines, 730 points, from Jan 1, 2025 to Dec 31, 2025, between -?[\d.]+ and -?[\d.]+ degrees\./,
    );
    await stage.getByRole("button", { name: "Porto" }).click();
    await expect(plot).toHaveAccessibleDescription(/1 line, 365 points/);
});

test("the data table gives every point of both cities, a few rows at a time", async ({
    page,
}) => {
    const stage = await openExample(page, "accessible-line");
    const toggle = stage.getByRole("button", { name: "Show data table" });
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await toggle.click();
    const region = stage.getByRole("region", {
        name: "Daily mean temperature in Lisbon and Porto, every day of 2025",
    });
    await expect(region).toBeVisible();
    const table = region.getByRole("table");
    // the real size, header row included; only the rows in view are in the DOM
    await expect(table).toHaveAttribute("aria-rowcount", "366");
    await expect(region.getByRole("columnheader")).toHaveText([
        /Day/,
        /Lisbon/,
        /Porto/,
    ]);
    const rows = part(region, "data-table-row");
    expect(await rows.count()).toBeLessThan(60);
    // a row is a day: its header, then each city's value
    await expect(rows.first()).toHaveText(
        /Jan 1, 2025\s*-?[\d.]+ °C\s*-?[\d.]+ °C/,
    );
    await expect(rows.first()).toHaveAttribute("aria-rowindex", "2");

    await stage.getByRole("button", { name: "Hide data table" }).click();
    await expect(stage.getByRole("region")).toHaveCount(0);
});

test("a column header sorts the table, and says its order", async ({
    page,
}) => {
    const stage = await openExample(page, "accessible-line");
    await stage.getByRole("button", { name: "Show data table" }).click();
    const region = stage.getByRole("region");
    const day = region.getByRole("columnheader", { name: "Day" });
    const lisbon = region.getByRole("columnheader", { name: "Lisbon" });
    await expect(day).toHaveAttribute("aria-sort", "ascending");
    await expect(lisbon).not.toHaveAttribute("aria-sort");
    const first = part(region, "data-table-row").first();
    const value = async () =>
        Number(
            (await first.locator("td").first().textContent())?.split(" ")[0],
        );

    // by the keyboard: the header's button is a tab stop
    await lisbon.getByRole("button").focus();
    await page.keyboard.press("Enter");
    await expect(lisbon).toHaveAttribute("aria-sort", "ascending");
    await expect(day).not.toHaveAttribute("aria-sort");
    await expect(first).toHaveAttribute("aria-rowindex", "2");
    const coldest = await value();
    await page.keyboard.press("Enter");
    await expect(lisbon).toHaveAttribute("aria-sort", "descending");
    await expect.poll(value).toBeGreaterThan(coldest);
});
