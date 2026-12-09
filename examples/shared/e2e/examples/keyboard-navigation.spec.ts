import { expect, test } from "@playwright/test";
import { openExample, PLOT } from "../helpers";

// keyboard-navigation: the three levels of focus, the app's own keys, the commands behind them
// and the help written from the keymap.

test("the keys walk chart, series and point, and the path says where the focus is", async ({
    page,
}) => {
    const stage = await openExample(page, "keyboard-navigation");
    const path = stage.getByTestId("focus-path");
    const heard = stage.getByTestId("heard").locator("li");
    await expect(path).toHaveAttribute("data-level", "chart");
    await expect(path).toHaveText("Focus: Chart");
    await page.keyboard.press("Tab");
    await expect(stage.locator(PLOT)).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(path).toHaveAttribute("data-level", "series");
    await expect(path).toHaveText("Focus: Chart › Core");
    await expect(heard.first()).toHaveText(/^Core, series 1 of 3: 12 points, /);
    await page.keyboard.press("Enter");
    await expect(path).toHaveAttribute("data-level", "point");
    await expect(path).toHaveText("Focus: Chart › Core › Jan");
    await expect(heard.first()).toHaveText(
        /^Core, Jan: [\d.,]+ thousand dollars\. Point 1 of 12\.$/,
    );
    await expect(stage.getByTestId("focus-indicator")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(path).toHaveAttribute("data-level", "series");
    await page.keyboard.press("Escape");
    await expect(path).toHaveAttribute("data-level", "chart");
});

test("the app's keymap adds J and K, and the walk wraps at the ends", async ({
    page,
}) => {
    const stage = await openExample(page, "keyboard-navigation");
    const path = stage.getByTestId("focus-path");
    await stage.locator(PLOT).focus();
    await page.keyboard.press("j");
    await expect(path).toHaveText("Focus: Chart › Core");
    await page.keyboard.press("j");
    await expect(path).toHaveText("Focus: Chart › Cloud");
    await page.keyboard.press("k");
    await expect(path).toHaveText("Focus: Chart › Core");
    // wrap: before the first series is the last
    await page.keyboard.press("k");
    await expect(path).toHaveText("Focus: Chart › Support");
    await page.keyboard.press("Enter");
    await page.keyboard.press("k");
    await expect(path).toHaveText("Focus: Chart › Support › Dec");
});

test("the buttons run the same commands the keys do", async ({ page }) => {
    const stage = await openExample(page, "keyboard-navigation");
    const path = stage.getByTestId("focus-path");
    const button = (name: string) =>
        stage.getByRole("button", { name, exact: true });
    await expect(button("Out")).toBeDisabled();
    await button("Next").click();
    await expect(path).toHaveText("Focus: Chart › Core");
    await button("In").click();
    await expect(path).toHaveText("Focus: Chart › Core › Jan");
    await button("Next").click();
    await expect(path).toHaveText("Focus: Chart › Core › Feb");
    await button("Previous").click();
    await expect(path).toHaveText("Focus: Chart › Core › Jan");
    await button("Out").click();
    await expect(path).toHaveAttribute("data-level", "series");
});

test("the keys' help is written from the keymap, the app's keys included", async ({
    page,
}) => {
    const stage = await openExample(page, "keyboard-navigation");
    const help = stage.getByTestId("keys-help");
    const next = help
        .locator("div")
        .filter({ hasText: "Next series, or next point" });
    await expect(next).toHaveCount(1);
    await expect(next.locator("kbd")).toContainText(["j"]);
    const previous = help
        .locator("div")
        .filter({ hasText: "Previous series, or previous point" });
    await expect(previous.locator("kbd")).toContainText(["k"]);
    expect(await help.locator("dd").count()).toBeGreaterThan(8);
});
