// Great defaults: three charts from rows and a list of series kinds, with no scale, domain, tick
// or colour configuration, labelled by the format entry in the browser's locale and zone.
import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, test } from "@playwright/test";
import { PLAYGROUND } from "../../../../../scripts/ports.ts";

test.use({ locale: "en-US", timezoneId: "America/New_York" });

/** An axis' tick labels: each tick's lines joined by " | ", with plain spaces. */
async function labelsOf(chart: Locator, axisId: string): Promise<string[]> {
    const ticks = chart.locator(
        `[data-testid="axis-${axisId}"] [data-charts-part="axis-tick"]`,
    );
    await expect(ticks.first()).toBeAttached();
    return ticks.evaluateAll((elements) =>
        elements.map((element) => {
            const lines = [...element.querySelectorAll("tspan")].map(
                (line) => line.textContent ?? "",
            );
            return (lines.length > 0 ? lines : [element.textContent ?? ""])
                .join(" | ")
                .replace(/[  ]/g, " ");
        }),
    );
}

test.describe("great-defaults", () => {
    test.beforeEach(async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(`${PLAYGROUND}/great-defaults`);
    });

    test("a line over dates: month ticks under their year, a nice value axis in whole steps", async ({
        page,
    }) => {
        const chart = page.getByTestId("defaults-line");
        await expect(chart.locator('[data-charts-part="line"]')).toHaveCount(2);
        // ninety days in half the page: a tick a month, the interval read from the span shown;
        // the year is said once, under the first
        expect(await labelsOf(chart, "x")).toEqual([
            "Jan | 2026",
            "Feb",
            "Mar",
        ]);
        const y = await labelsOf(chart, "y");
        expect(y.length).toBeGreaterThanOrEqual(4);
        expect(y.length).toBeLessThanOrEqual(8);
        // whole numbers at whole steps, the data between the first and the last tick
        expect(y.every((label) => /^[\d,]+$/.test(label))).toBe(true);
        expect(y[0]).toBe("0");
        expect(y.at(-1)).toBe("700");
    });

    test("bars over strings: a tick per category, a value axis from zero", async ({
        page,
    }) => {
        const chart = page.getByTestId("defaults-bars");
        await expect(chart.locator('[data-charts-part="bar"]')).toHaveCount(10);
        expect(await labelsOf(chart, "x")).toEqual([
            "Design",
            "Web",
            "Mobile",
            "Data",
            "Support",
        ]);
        const y = await labelsOf(chart, "y");
        expect(y[0]).toBe("0");
        expect(y.at(-1)).toBe("70");
        expect(y.length).toBeGreaterThanOrEqual(4);
        expect(y.length).toBeLessThanOrEqual(8);
        // every bar stands on zero: the bottom of the plot
        const bottoms = await chart
            .locator('[data-charts-part="bar"]')
            .evaluateAll((bars) =>
                bars.map((bar) =>
                    Math.round(
                        Number(bar.getAttribute("y")) +
                            Number(bar.getAttribute("height")),
                    ),
                ),
            );
        expect(new Set(bottoms).size).toBe(1);
    });

    test("a scatter of numbers: two nice linear axes at the precision of their steps", async ({
        page,
    }) => {
        const chart = page.getByTestId("defaults-scatter");
        await expect(chart.locator('[data-charts-part="point"]')).toHaveCount(
            160,
        );
        const x = await labelsOf(chart, "x");
        expect(x[0]).toBe("0");
        expect(x.at(-1)).toBe("10");
        expect(x.length).toBeGreaterThanOrEqual(5);
        expect(x.length).toBeLessThanOrEqual(14);
        const y = await labelsOf(chart, "y");
        expect(y.length).toBeGreaterThanOrEqual(4);
        expect(y.length).toBeLessThanOrEqual(8);
        expect(
            new Set([...x, ...y].map((label) => label.includes("."))).size,
        ).toBe(1);
    });

    test("each series takes the theme's colour of its index, with no colour of its own", async ({
        page,
    }) => {
        const chart = page.getByTestId("defaults-bars");
        const series = chart.locator('[data-charts-part="series"]');
        await expect(series).toHaveCount(2);
        expect(
            await series.evaluateAll((elements) =>
                elements.map((element) => [
                    element.getAttribute("data-series-id"),
                    element.getAttribute("data-series-index"),
                ]),
            ),
        ).toEqual([
            ["opened", "1"],
            ["closed", "2"],
        ]);
        const colors = await series.evaluateAll((elements) =>
            elements.map((element) => getComputedStyle(element).color),
        );
        expect(new Set(colors).size).toBe(2);
        // the legend's items carry the same index
        await expect(
            chart.locator('[data-charts-part="legend-item"]').nth(1),
        ).toHaveAttribute("data-series-index", "2");
    });

    test("has no axe violation in either theme", async ({ page }) => {
        await expect(
            page
                .getByTestId("defaults-scatter")
                .locator('[data-charts-part="point"]'),
        ).toHaveCount(160);
        await page.emulateMedia({ colorScheme: "light" });
        expect((await new AxeBuilder({ page }).analyze()).violations).toEqual(
            [],
        );
        await page.emulateMedia({ colorScheme: "dark" });
        expect((await new AxeBuilder({ page }).analyze()).violations).toEqual(
            [],
        );
    });
});
