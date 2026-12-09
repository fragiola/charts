import { expect, test } from "@playwright/test";
import { openExample, part } from "../helpers";

// assistant: a scripted assistant driving the chart by JSON tool calls, with no network.

test("a call the model refuses comes back as data, and the corrected call is applied", async ({
    page,
}) => {
    const stage = await openExample(page, "assistant");
    // from here on, nothing may leave the page: the assistant is a script
    const requests: string[] = [];
    page.on("request", (request) => requests.push(request.url()));
    const root = part(stage, "root");
    const transcript = stage.getByTestId("transcript");
    await expect(transcript).toHaveText(/Pick a request/);
    await expect(
        stage.getByRole("group", {
            name: /Ask the assistant \(it has \d+ tools/,
        }),
    ).toBeVisible();
    await stage.getByRole("button", { name: "Zoom to the summer" }).click();
    const exchange = transcript.locator("li").first();
    await expect(exchange.locator("code")).toHaveCount(2);
    // the first call named the season: refused, with the field at fault
    await expect(exchange.getByTestId("refusal")).toHaveCount(1);
    await expect(exchange.getByTestId("refusal")).toContainText("/domain");
    await expect(exchange).toContainText("applied");
    await expect(exchange).toContainText("Showing June to August.");
    await expect(root).toHaveAttribute("data-zoomed", "");
    // nothing left the page
    expect(requests).toEqual([]);
});

test("a batch is one step, and an unknown command is refused", async ({
    page,
}) => {
    const stage = await openExample(page, "assistant");
    const transcript = stage.getByTestId("transcript");
    await stage
        .getByRole("button", { name: "Mark the warmest day in Lisbon" })
        .click();
    await expect(part(stage, "point")).toHaveCount(1);
    await expect(transcript.locator("li").first()).toContainText(
        "The warmest day in Lisbon is selected.",
    );
    await stage.getByRole("button", { name: "Delete the chart" }).click();
    const latest = transcript.locator("li").first();
    await expect(latest.getByTestId("refusal")).toHaveCount(1);
    await expect(latest).toContainText("There is no tool for that.");
    await expect(part(stage, "line")).toHaveCount(2);
});

test("the middleware is the boundary: the last visible city cannot be hidden, by anyone", async ({
    page,
}) => {
    const stage = await openExample(page, "assistant");
    const transcript = stage.getByTestId("transcript");
    await stage.getByRole("button", { name: "Hide Porto" }).click();
    await expect(part(stage, "line")).toHaveCount(1);
    await expect(transcript.locator("li").first()).toContainText(
        "Porto is hidden.",
    );
    await stage.getByRole("button", { name: "Hide Lisbon" }).click();
    const latest = transcript.locator("li").first();
    await expect(latest.getByTestId("refusal")).toContainText(
        "The last visible series cannot be hidden",
    );
    await expect(latest).toContainText(
        "Lisbon is the only city shown, so it stays.",
    );
    await expect(part(stage, "line")).toHaveCount(1);
    // the legend goes through the same middleware
    const lisbon = stage
        .getByRole("group", { name: "Cities" })
        .getByRole("button", { name: "Lisbon" });
    await lisbon.click();
    await expect(lisbon).toHaveAttribute("aria-pressed", "true");
    await stage.getByRole("button", { name: "Start over" }).click();
    await expect(part(stage, "line")).toHaveCount(2);
});
