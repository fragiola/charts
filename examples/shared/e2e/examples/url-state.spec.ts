import { expect, test } from "@playwright/test";
import { openExample, PLOT, part, pointIn, reset } from "../helpers";

// url-state: the zoom, the hidden series and the selection in the address, written by app code
// and restored through the model's commands.

test("a change is written to the address, and a reload restores it", async ({
    page,
}) => {
    const stage = await openExample(page, "url-state");
    const root = part(stage, "root");
    const link = stage.getByTestId("link");
    await expect(link).toHaveText(/^Nothing to share yet/);
    expect(new URL(page.url()).hash).toBe("");
    const point = await pointIn(stage.locator(PLOT));
    await page.mouse.move(point.x, point.y);
    await page.mouse.wheel(0, -600);
    await expect(root).toHaveAttribute("data-zoomed", "");
    await stage.getByRole("button", { name: "Porto" }).click();
    await expect(link).toHaveText(/^#view=day.*hidden=porto/);
    await expect.poll(() => new URL(page.url()).hash).toMatch(/hidden=porto/);
    // the embed's own query is untouched
    expect(new URL(page.url()).searchParams.get("id")).toBe("url-state");
    const shown = await link.textContent();
    await reset(page);
    await expect(root).toHaveAttribute("data-zoomed", "");
    await expect(part(stage, "line")).toHaveCount(1);
    await expect(link).toHaveText(shown ?? "");
});

test("a shared link restores a view as one step, and Clear goes back to the default", async ({
    page,
}) => {
    const stage = await openExample(page, "url-state");
    const root = part(stage, "root");
    await stage.getByRole("button", { name: "Open a shared link" }).click();
    await expect(root).toHaveAttribute("data-zoomed", "");
    await expect(part(stage, "line")).toHaveCount(1);
    await expect(part(stage, "point")).toHaveCount(1);
    await expect(stage.getByTestId("link")).toHaveText(/select=lisbon\.200$/);
    await stage.getByRole("button", { name: "Clear" }).click();
    await expect(root).not.toHaveAttribute("data-zoomed");
    await expect(part(stage, "line")).toHaveCount(2);
    await expect(part(stage, "point")).toHaveCount(0);
    await expect.poll(() => new URL(page.url()).hash).toBe("");
});

test("a link the model refuses changes nothing, and says why", async ({
    page,
}) => {
    const stage = await openExample(page, "url-state");
    const root = part(stage, "root");
    await expect(stage.getByTestId("refusal")).toHaveCount(0);
    await stage.getByRole("button", { name: "Open a broken link" }).click();
    const refusal = stage.getByTestId("refusal");
    await expect(refusal).toHaveRole("alert");
    await expect(refusal).toContainText(
        "The link was refused, and nothing changed",
    );
    // all or nothing: the link's zoom was valid, and was not applied
    await expect(root).not.toHaveAttribute("data-zoomed");
    await expect(part(stage, "point")).toHaveCount(0);
    // the person's next change answers it
    await stage.getByRole("button", { name: "Porto" }).click();
    await expect(refusal).toHaveCount(0);
});
