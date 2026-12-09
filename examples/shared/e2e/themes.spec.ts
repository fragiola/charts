// From Pivot Table (fragiola/pivot-table, examples/shared/e2e/themes.spec.ts), same author and licence (itself from
// Query Builder's and Calendar's).
import { expect, type Page, test } from "@playwright/test";
import { openExample, part, styleOf, THEMES } from "./helpers";

// The example themes (examples/shared/src/themes) are values every framework's examples read, so
// their checks run against each framework's embed: checked on computed styles (verify by
// compiling, not by reading class names).
//
// The themes change shape, not only colour: the chart's frame, the labels' font and size, and the
// charts' own shapes (a line's width, the gridlines' dashes, a legend swatch, a canvas point's
// shape). That is what shows a reader the package is headless: every look is the app's.

type ThemeName = (typeof THEMES)[number]["name"];

/** The shapes of the basic line chart: its frame, a tick label, a line, a gridline, a swatch. */
async function shapes(page: Page) {
    const label = page.locator('[data-charts-part="axis-tick"] text').first();
    return {
        radius: await styleOf(
            part(page, "root").first(),
            "borderTopLeftRadius",
        ),
        font: await styleOf(label, "fontFamily"),
        size: await styleOf(label, "fontSize"),
        line: await styleOf(part(page, "line").first(), "strokeWidth"),
        dash: await styleOf(part(page, "gridline").first(), "strokeDasharray"),
        swatch: await styleOf(
            part(page, "legend-item").first().locator("span"),
            "borderTopLeftRadius",
        ),
    };
}

async function look(page: Page, theme: ThemeName) {
    await openExample(page, "composed-line", { theme });
    return shapes(page);
}

for (const theme of THEMES) {
    test(`${theme.name} loads, and its scheme reaches the page`, async ({
        page,
    }) => {
        await openExample(page, "composed-line", { theme: theme.name });
        await expect(page.locator("html")).toHaveAttribute(
            "data-theme",
            theme.scheme,
        );
        expect(await styleOf(part(page, "root").first(), "colorScheme")).toBe(
            theme.scheme,
        );
    });
}

test("light and dark paint different charts with the same shapes", async ({
    page,
}) => {
    const paint = async (theme: "light" | "dark") => {
        await openExample(page, "composed-line", { theme });
        return {
            frame: await styleOf(part(page, "root").first(), "backgroundColor"),
            series: await styleOf(part(page, "line").first(), "stroke"),
            shapes: await shapes(page),
        };
    };
    const light = await paint("light");
    const dark = await paint("dark");
    expect(light.frame).not.toBe(dark.frame);
    expect(light.series).not.toBe(dark.series);
    expect(dark.shapes).toEqual(light.shapes);
});

test("ide: a square frame, hairlines, solid gridlines, square swatches", async ({
    page,
}) => {
    const s = await look(page, "ide");
    expect(s.radius).toBe("0px");
    expect(s.line).toBe("1px");
    expect(s.dash).toBe("none");
    expect(s.swatch).toBe("0px");
});

test("paper: a rounded frame, thick lines, dotted gridlines, a serif face", async ({
    page,
}) => {
    const s = await look(page, "paper");
    expect(Number.parseFloat(s.radius)).toBeGreaterThan(12);
    expect(s.line).toBe("2.5px");
    expect(s.dash).toBe("1px, 5px");
    expect(s.font).toMatch(/serif|Georgia|Palatino/i);
});

test("terminal: monospace, a square frame, dashed gridlines", async ({
    page,
}) => {
    const s = await look(page, "terminal");
    expect(s.radius).toBe("0px");
    expect(s.dash).toBe("4px, 4px");
    expect(s.font).toMatch(/mono|Menlo|Consolas/i);
});

test("ide, paper and terminal differ from light in shape, not only colour", async ({
    page,
}) => {
    const light = await look(page, "light");
    expect(light.dash).toBe("none");
    for (const theme of ["ide", "paper", "terminal"] as const) {
        const s = await look(page, theme);
        expect(s.size, theme).not.toBe(light.size);
        expect(s.line, theme).not.toBe(light.line);
        expect(s.radius, theme).not.toBe(light.radius);
    }
});

test("a canvas takes the theme's shape tokens from its own element", async ({
    page,
}) => {
    const tokens = async (theme: ThemeName) => {
        await openExample(page, "scatter-canvas", { theme });
        return part(page, "canvas")
            .first()
            .evaluate((element) => {
                const style = getComputedStyle(element);
                const read = (name: string) =>
                    style.getPropertyValue(name).trim();
                return {
                    shape: read("--charts-point-shape"),
                    size: read("--charts-point-size"),
                    color: read("--charts-series-north-color"),
                };
            });
    };
    const light = await tokens("light");
    const terminal = await tokens("terminal");
    expect(light.shape).toBe("circle");
    expect(terminal.shape).toBe("square");
    expect(terminal.size).not.toBe(light.size);
    expect(terminal.color).not.toBe(light.color);
});
