import { expect, test } from "@playwright/test";
import { openExample, PLOT, part } from "../helpers";

// data-table: three series with different x values as one native table, sortable, in the app's
// words.

test("the table joins the stations on the week, with the app's words for what is missing", async ({
    page,
}) => {
    const stage = await openExample(page, "data-table");
    await expect(stage.locator(PLOT)).toHaveAccessibleName(
        "Weekly rainfall at the Coast, Valley and Peak stations, January to June 2025",
    );
    const table = stage.getByRole("table", {
        name: "Rainfall per week at three stations, January to June 2025, in millimetres",
    });
    await expect(table).toBeVisible();
    await expect(table.getByRole("columnheader")).toHaveText([
        /Week of/,
        /Coast/,
        /Valley/,
        /Peak/,
    ]);
    // the real size, whatever is rendered
    expect(Number(await table.getAttribute("aria-rowcount"))).toBeGreaterThan(
        20,
    );
    // the valley reports every second week, and the peak lost some: said in words, not left blank
    await expect(table.getByText("no report").first()).toBeVisible();
    await expect(table.getByRole("cell").first()).not.toBeEmpty();
});

test("a header sorts by its column, and the app's buttons set the sort", async ({
    page,
}) => {
    const stage = await openExample(page, "data-table");
    const table = stage.getByRole("table");
    const week = table.getByRole("columnheader", { name: /Week of/ });
    const coast = table.getByRole("columnheader", { name: /Coast/ });
    // the rendered rows: the table's spacers stand for the ones out of view
    const rows = table.locator(
        'tbody tr:not([data-charts-part="data-table-spacer"])',
    );
    await expect(week).toHaveAttribute("aria-sort", "ascending");
    const firstWeek = await rows.first().textContent();
    await coast.getByRole("button").click();
    await expect(coast).toHaveAttribute("aria-sort", /ascending|descending/);
    await expect(week).not.toHaveAttribute("aria-sort", /ascending|descending/);
    await stage
        .getByRole("button", { name: "Wettest weeks on the coast" })
        .click();
    await expect(coast).toHaveAttribute("aria-sort", "descending");
    await expect(rows.first()).not.toHaveText(firstWeek ?? "");
    await stage.getByRole("button", { name: "In date order" }).click();
    await expect(week).toHaveAttribute("aria-sort", "ascending");
    await expect(rows.first()).toHaveText(firstWeek ?? "");
});

test("the chart draws a point per report, with gaps where none came", async ({
    page,
}) => {
    const stage = await openExample(page, "data-table");
    await expect(part(stage, "line")).toHaveCount(3);
    expect(await part(stage, "point").count()).toBeGreaterThan(30);
    await stage
        .getByRole("group", { name: "Stations" })
        .getByRole("button")
        .first()
        .click();
    await expect(part(stage, "line")).toHaveCount(2);
});
