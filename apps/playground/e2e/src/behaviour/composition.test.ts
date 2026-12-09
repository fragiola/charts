import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { PLAYGROUND } from "../../../../../scripts/ports.ts";

test.describe("bars-composition", () => {
    test("draws grouped and stacked bars, with no axe violation in either theme", async ({
        page,
    }) => {
        await page.emulateMedia({ colorScheme: "light" });
        await page.goto(`${PLAYGROUND}/bars-composition`);
        const grouped = page.getByTestId("bars-grouped");
        const stacked = page.getByTestId("bars-stacked");
        await expect(grouped.locator('[data-charts-part="bar"]')).toHaveCount(
            36,
        );
        await expect(stacked.locator('[data-charts-part="bar"]')).toHaveCount(
            36,
        );
        expect((await new AxeBuilder({ page }).analyze()).violations).toEqual(
            [],
        );
        await page.emulateMedia({ colorScheme: "dark" });
        expect((await new AxeBuilder({ page }).analyze()).violations).toEqual(
            [],
        );
    });

    test("marks the hovered and the clicked bar through data-*", async ({
        page,
    }) => {
        await page.goto(`${PLAYGROUND}/bars-composition`);
        const bar = page
            .getByTestId("bars-grouped")
            .locator('[data-charts-part="bar"]')
            .nth(4);
        await expect(bar).toBeAttached();
        const box = await bar.boundingBox();
        if (!box) throw new Error("no bar box");
        await page.mouse.move(box.x + box.width / 2, box.y + box.height - 2);
        await expect(bar).toHaveAttribute("data-hovered", "");
        await page.mouse.down();
        await page.mouse.up();
        await expect(bar).toHaveAttribute("data-selected", "");
    });
});

test.describe("custom-render", () => {
    test("re-composes the chart: dashed forecast, tooltip as an aside, hook-fed readout", async ({
        page,
    }) => {
        await page.goto(`${PLAYGROUND}/custom-render`);
        const root = page.getByTestId("chart");
        const forecast = root.locator(
            '[data-series-id="walk-2"][data-charts-part="line"]',
        );
        await expect(forecast).toHaveAttribute("d", /^M/);
        expect(
            await forecast.evaluate(
                (path) => getComputedStyle(path).strokeDasharray,
            ),
        ).not.toBe("none");
        await expect(
            root
                .locator('[data-month-start][data-charts-part="axis-tick"]')
                .first(),
        ).toBeAttached();

        const box = await root
            .locator('[data-charts-part="plot"]')
            .boundingBox();
        if (!box) throw new Error("no plot box");
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await expect(
            root.locator('aside[data-charts-part="tooltip"]'),
        ).toBeVisible();
        await expect(page.getByTestId("readout")).toContainText(
            /Measured|Forecast/,
        );

        await root.getByRole("button", { name: /Forecast/ }).click();
        await expect(forecast).toHaveCount(0);
        expect((await new AxeBuilder({ page }).analyze()).violations).toEqual(
            [],
        );
    });
    test("the tooltip sits beside the point and flips to stay in the plot, with no CSS translate", async ({
        page,
    }) => {
        await page.goto(`${PLAYGROUND}/custom-render`);
        const root = page.getByTestId("chart");
        const box = await root
            .locator('[data-charts-part="plot"]')
            .boundingBox();
        if (!box) throw new Error("no plot box");
        const tooltip = root.locator('[data-charts-part="tooltip"]');
        const marker = root.locator('[data-charts-part="crosshair-marker"]');
        const centre = async (locator: typeof marker) => {
            const rect = await locator.boundingBox();
            if (!rect) throw new Error("no box");
            return {
                ...rect,
                cx: rect.x + rect.width / 2,
                cy: rect.y + rect.height / 2,
            };
        };

        // in the middle there is room on the right: 16 pixels from the point, centred on it
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await expect(tooltip).toHaveAttribute("data-side", "right");
        const point = await centre(marker);
        const placed = await centre(tooltip);
        expect(Math.abs(placed.x - point.cx - 16)).toBeLessThanOrEqual(1);
        expect(Math.abs(placed.cy - point.cy)).toBeLessThanOrEqual(1);
        expect(
            await tooltip.evaluate((node) => getComputedStyle(node).translate),
        ).toBe("none");

        // at the right edge it flips, and stays inside the plot
        await page.mouse.move(box.x + box.width - 24, box.y + box.height / 2);
        await expect(tooltip).toHaveAttribute("data-side", "left");
        const edge = await centre(marker);
        const flipped = await centre(tooltip);
        expect(
            Math.abs(edge.cx - (flipped.x + flipped.width) - 16),
        ).toBeLessThanOrEqual(1);
        expect(flipped.x + flipped.width).toBeLessThanOrEqual(
            box.x + box.width,
        );
    });
});
