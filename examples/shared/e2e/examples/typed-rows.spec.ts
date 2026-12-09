import { expect, test } from "@playwright/test";
import { openExample, PLOT, part } from "../helpers";

// typed-rows: a chart from rows whose ids (the measured fields, the axes x and y) are bound to
// the namespace with `typedChart`. The types are the compiler's; here the chart runs as an
// untyped one would, and the typed hook, legend and controlled selection work by those ids.

test("the rows' fields are the series ids the typed parts and hooks use", async ({
    page,
}) => {
    const stage = await openExample(page, "typed-rows");
    await expect(stage.locator(PLOT)).toHaveAccessibleName(
        "Sales per quarter of 2025, online and in stores",
    );
    await expect(
        part(stage, "bar", { "data-series-id": "online" }),
    ).toHaveCount(4);
    await expect(
        part(stage, "bar", { "data-series-id": "stores" }),
    ).toHaveCount(4);
    await expect(part(stage, "axis", { "data-axis-id": "x" })).toHaveCount(1);
    await expect(part(stage, "axis", { "data-axis-id": "y" })).toHaveCount(1);

    const legend = stage.getByRole("group", { name: "Channels" });
    await expect(legend.getByRole("button")).toHaveText(["Online", "Stores"]);

    const toggle = stage.getByRole("button", { name: "Show the stores" });
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await expect(
        part(stage, "bar", { "data-series-id": "stores" }),
    ).toHaveCount(0);
    await expect(
        legend.getByRole("button", { name: "Stores" }),
    ).toHaveAttribute("aria-pressed", "false");
});

test("a click selects a bar through the typed controlled selection", async ({
    page,
}) => {
    const stage = await openExample(page, "typed-rows");
    await expect(stage.getByTestId("picked")).toHaveText("Click a bar");
    const bar = part(stage, "bar", { "data-series-id": "stores" }).nth(3);
    await bar.click();
    await expect(bar).toHaveAttribute("data-selected", "");
    await expect(stage.getByTestId("picked")).toHaveText(
        "Stores, Q4: 151 thousand",
    );
});
