import { expect, test } from "@playwright/test";
import { hoverPlot, openExample, PLOT, part } from "../helpers";

// typed-ids: the chart's ids bound once with `typedChart`. The types are checked by the
// compiler (the example's `@ts-expect-error` lines fail `tsc` if a typo compiles); here, the
// chart runs the same as an untyped one, and the typos' run-time answers are shown.

test("the typed parts draw the chart, and the typed hook toggles a series", async ({
    page,
}) => {
    const stage = await openExample(page, "typed-ids");
    await expect(stage.locator(PLOT)).toHaveAccessibleName(
        "Revenue and cost per month in 2025, thousands of dollars",
    );
    await expect(part(stage, "line")).toHaveCount(2);
    // no wrapper: the typed namespace renders the same parts
    await expect(part(stage, "root")).toHaveCount(1);
    await hoverPlot(page, stage);
    await expect(stage.getByTestId("tooltip")).toHaveText(
        /(Revenue|Cost)\s*[\d.,]+ thousand/,
    );
    const compare = stage.getByRole("button", { name: "Compare with cost" });
    await expect(compare).toHaveAttribute("aria-pressed", "true");
    await compare.click();
    await expect(compare).toHaveAttribute("aria-pressed", "false");
    await expect(part(stage, "line")).toHaveCount(1);
    await expect(
        stage
            .getByRole("group", { name: "Series" })
            .getByRole("button", { name: "Cost" }),
    ).toHaveAttribute("aria-pressed", "false");
});

test("a typo the compiler refuses is, at run time, an answer and never a throw", async ({
    page,
}) => {
    const stage = await openExample(page, "typed-ids");
    const list = stage.getByTestId("typos").locator("li");
    await expect(list).toHaveCount(0);
    await stage
        .getByRole("button", { name: "Run three typos the compiler refuses" })
        .click();
    await expect(list).toHaveCount(3);
    await expect(list.nth(0)).toContainText('seriesId: "revenu"');
    await expect(list.nth(0)).toContainText(/not_found|invalid/);
    await expect(list.nth(1)).toContainText(/not_found|invalid/);
    await expect(list.nth(2)).toContainText("undefined: no such series");
    // nothing changed
    await expect(part(stage, "line")).toHaveCount(2);
    await expect(part(stage, "root")).not.toHaveAttribute("data-zoomed");
});
