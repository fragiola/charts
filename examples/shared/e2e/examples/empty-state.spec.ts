import { expect, test } from "@playwright/test";
import { openExample, part } from "../helpers";

// empty-state: rows that come and go under one root.

test("shows the app's message with no rows, and the bars when they arrive", async ({
    page,
}) => {
    const stage = await openExample(page, "empty-state");
    await expect(part(stage, "bar")).toHaveCount(5);
    await expect(part(stage, "empty")).toHaveCount(0);
    await expect(part(stage, "root")).not.toHaveAttribute("data-invalid");

    await stage.getByRole("button", { name: "Clear the data" }).click();
    await expect(part(stage, "bar")).toHaveCount(0);
    await expect(part(stage, "empty")).toHaveText("No tickets to show yet");
    // no rows is an empty chart, not a wrong one
    await expect(part(stage, "root")).not.toHaveAttribute("data-invalid");

    await stage.getByRole("button", { name: "Load the data" }).click();
    await expect(part(stage, "bar")).toHaveCount(5);
    await expect(part(stage, "empty")).toHaveCount(0);
    await expect(
        part(stage, "axis", { "data-axis-id": "x" }).locator("text"),
    ).toHaveText(["Mon", "Tue", "Wed", "Thu", "Fri"]);
});
