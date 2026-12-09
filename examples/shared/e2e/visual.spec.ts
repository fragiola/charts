import { expect, test } from "@playwright/test";
import { hoverPlot, openExample, settled, THEMES } from "./helpers";
import { screenshotName, VISUAL_EXAMPLES } from "./visual-examples";

// Visual regression for the recipes: the basics and the styling examples in every theme, against
// the golden screenshots of e2e/screenshots/<framework>. A change of look that nobody meant (a
// token renamed, a part's structure, a default style) shows here as a different picture.
//
// It runs in CI's Playwright image only (or with VISUAL=1 in that image): the images are made
// there, and another machine's fonts and rasteriser draw other pixels. The README says how to
// update them.

test.skip(
    !process.env.CI && !process.env.VISUAL,
    "the visual layer runs in CI's Playwright image (set VISUAL=1 to run it there)",
);

for (const slug of VISUAL_EXAMPLES) {
    for (const theme of THEMES) {
        test(`${slug} looks the same in ${theme.name}`, async ({ page }) => {
            const stage = await openExample(page, slug, { theme: theme.name });
            // the pointer out of the way, the fonts loaded, the last render committed
            await page.mouse.move(0, 0);
            await page.evaluate(() => document.fonts.ready);
            await settled(page);
            await expect(stage).toHaveScreenshot(
                screenshotName(slug, theme.name),
            );
        });
    }
}

// The tooltip is the recipe of two of them: one more picture each, with the pointer on the plot.
for (const slug of ["custom-render", "custom-tooltip"] as const) {
    test(`${slug} looks the same with its tooltip open`, async ({ page }) => {
        const stage = await openExample(page, slug, { theme: "light" });
        await page.evaluate(() => document.fonts.ready);
        await hoverPlot(page, stage);
        await expect(stage.getByTestId("tooltip")).toBeVisible();
        await settled(page);
        await expect(stage).toHaveScreenshot(
            screenshotName(slug, "light-tooltip"),
        );
    });
}
