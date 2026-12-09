import { expect, test } from "@playwright/test";
import { openExample, PLOT, part, pointIn } from "../helpers";

// streaming: a feed appended to the data store, a sliding window, and a viewport that follows.

const appended = (stage: import("@playwright/test").Locator) =>
    stage
        .getByTestId("feed-status")
        .evaluate((element) => Number(element.getAttribute("data-appended")));

test("the store grows by what is appended, and Pause stops the feed", async ({
    page,
}) => {
    const stage = await openExample(page, "streaming");
    await expect(stage.locator(PLOT)).toHaveAccessibleName(
        "A sensor's readings, one a minute, live",
    );
    await expect(part(stage, "line")).toHaveCount(1);
    await expect.poll(() => appended(stage)).toBeGreaterThan(0);
    const line = part(stage, "line");
    const before = await line.getAttribute("d");
    await expect.poll(() => line.getAttribute("d")).not.toBe(before);
    await stage.getByRole("button", { name: "Pause" }).click();
    const paused = await appended(stage);
    const resume = stage.getByRole("button", { name: "Resume" });
    await expect(resume).toHaveAttribute("aria-pressed", "true");
    // nothing arrives while paused: checked after two feed ticks' worth of frames
    await page.waitForFunction(
        (start) => performance.now() - start > 600,
        await page.evaluate(() => performance.now()),
    );
    expect(await appended(stage)).toBe(paused);
    await resume.click();
    await expect.poll(() => appended(stage)).toBeGreaterThan(paused);
});

test("a zoom to the tail keeps following, scrolling back stops it, and Go live returns", async ({
    page,
}) => {
    const stage = await openExample(page, "streaming");
    const follow = stage.getByTestId("follow");
    const live = stage.getByRole("button", { name: "Go live" });
    await expect(follow).toHaveText("Live");
    await expect(live).toBeDisabled();
    await stage.getByRole("button", { name: "Last 6 hours" }).click();
    await expect(part(stage, "root")).toHaveAttribute("data-zoomed", "");
    // a window that ends at the newest point is still live
    await expect(follow).toHaveAttribute("data-following", "");
    // a drag to the right shows older data: the viewport stays where the person put it
    const plot = stage.locator(PLOT);
    const from = await pointIn(plot, 0.3, 0.5);
    const to = await pointIn(plot, 0.7, 0.5);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 6 });
    await page.mouse.up();
    await expect(follow).toHaveText("Scrolled back");
    await expect(live).toBeEnabled();
    await live.click();
    await expect(follow).toHaveText("Live");
});
