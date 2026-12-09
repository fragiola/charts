import { expect, test } from "@playwright/test";
import {
    axeViolations,
    collectErrors,
    EXAMPLES,
    openExample,
    PLOT,
    paintedPixels,
    part,
    styleOf,
    THEMES,
} from "./helpers";

// Forced colours (Windows contrast themes), emulated: the system leaves a handful of colours, so
// the example themes tell the series apart by something else, a dash per line and a shape per
// set of points. Both are data the themes set as tokens; the library draws them.

test.use({ forcedColors: "active" });

for (const example of EXAMPLES) {
    test(`${example.slug} renders in forced colours, axe clean`, async ({
        page,
    }) => {
        const errors = collectErrors(page);
        const stage = await openExample(page, example.slug);
        await expect(stage.locator(PLOT).first()).toHaveAccessibleName(/.+/);
        expect(await axeViolations(page)).toEqual([]);
        expect(errors).toEqual([]);
    });
}

for (const theme of THEMES) {
    test(`${theme.name}: the lines of an SVG chart differ by their dash`, async ({
        page,
    }) => {
        const stage = await openExample(page, "time-lines", {
            theme: theme.name,
        });
        const lines = part(stage, "line");
        const count = await lines.count();
        expect(count).toBeGreaterThan(1);
        const dashes: string[] = [];
        for (let i = 0; i < count; i++) {
            dashes.push(await styleOf(lines.nth(i), "strokeDasharray"));
        }
        expect(new Set(dashes).size).toBe(count);
        // drawn in a system colour, not the theme's
        const stroke = await styleOf(lines.first(), "stroke");
        const system = await page.evaluate(() => {
            const probe = document.createElement("span");
            probe.style.color = "CanvasText";
            document.body.append(probe);
            const color = getComputedStyle(probe).color;
            probe.remove();
            return color;
        });
        expect(stroke).toBe(system);
    });
}

test("outside forced colours the same lines are solid", async ({ browser }) => {
    const context = await browser.newContext({ forcedColors: "none" });
    const page = await context.newPage();
    const stage = await openExample(page, "time-lines");
    const lines = part(stage, "line");
    for (let i = 0; i < (await lines.count()); i++) {
        expect(await styleOf(lines.nth(i), "strokeDasharray")).toBe("none");
    }
    await context.close();
});

test("a canvas chart reads a shape per series, and paints with them", async ({
    page,
}) => {
    const stage = await openExample(page, "scatter-canvas");
    const tokens = await part(stage, "canvas")
        .first()
        .evaluate((element) => {
            const style = getComputedStyle(element);
            return [1, 2, 3, 4].map((place) =>
                style
                    .getPropertyValue(`--charts-series-${place}-point-shape`)
                    .trim(),
            );
        });
    expect(tokens).toEqual(["circle", "square", "diamond", "triangle"]);
    await expect.poll(() => paintedPixels(stage)).toBeGreaterThan(5000);
});

for (const scheme of ["light", "dark"] as const) {
    test(`the data table, open, is axe clean in ${scheme}`, async ({
        browser,
    }) => {
        const context = await browser.newContext({ forcedColors: "none" });
        const page = await context.newPage();
        const stage = await openExample(page, "accessible-line", {
            theme: scheme,
        });
        await stage.getByRole("button", { name: "Show data table" }).click();
        await expect(stage.getByRole("table")).toBeVisible();
        expect(await axeViolations(page)).toEqual([]);
        await context.close();
    });
}

test("the data table, open, is axe clean in forced colours", async ({
    page,
}) => {
    const stage = await openExample(page, "accessible-line");
    await stage.getByRole("button", { name: "Show data table" }).click();
    await expect(stage.getByRole("table")).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);
});
