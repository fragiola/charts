// What the WebGL and the worker painters do with a token (Issue #14). Both resolve a colour
// through a canvas off the page, where the canvas painter has its own context: under forced
// colours the three must paint the system colours the app's theme maps the series to, as the SVG
// parts show them, and go back to the authored colours after. And a translucent stroke is blended
// once per pixel: its joins and its ends are no darker than its straight runs (Issue #36: a
// dash falls on the same pixels on all three, and a `light-dark()` colour follows the scheme).
import { expect, type Locator, type Page, test } from "@playwright/test";
import "../page-globals.ts";
import { PLAYGROUND } from "../../../../../scripts/ports.ts";
import { compareStrokes, screenshotOf } from "./pixels.ts";

/** How many pixels of a screenshot have each colour (`r,g,b`), and the darkest ink. */
async function colours(page: Page, target: Locator) {
    const png = await screenshotOf(target);
    return page.evaluate(async (base64) => {
        const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
        const bitmap = await createImageBitmap(new Blob([bytes]));
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
        const context = canvas.getContext(
            "2d",
        ) as OffscreenCanvasRenderingContext2D;
        context.drawImage(bitmap, 0, 0);
        const { data } = context.getImageData(
            0,
            0,
            bitmap.width,
            bitmap.height,
        );
        const counts: Record<string, number> = {};
        let ink = 0;
        let inked = 0;
        for (let i = 0; i < data.length; i += 4) {
            const key = `${data[i]},${data[i + 1]},${data[i + 2]}`;
            counts[key] = (counts[key] ?? 0) + 1;
            const value =
                (255 -
                    Math.min(
                        data[i] as number,
                        data[i + 1] as number,
                        data[i + 2] as number,
                    )) /
                255;
            if (value > ink) ink = value;
            if (value > 0.4) inked++;
        }
        return { counts, ink, inked };
    }, png);
}

/** What the page resolves a CSS colour to, now, as `r,g,b`. */
const resolved = (page: Page, color: string) =>
    page.evaluate((value) => {
        const probe = document.createElement("span");
        probe.style.color = value;
        document.body.append(probe);
        const [r, g, b] = getComputedStyle(probe).color.match(/\d+/g) ?? [];
        probe.remove();
        return `${r},${g},${b}`;
    }, color);

/**
 * The series whose colour is compared: the third is mapped to `Highlight`, which is translucent
 * (its pixels are a blend, not the colour itself).
 */
const SERIES = [1, 2];

async function open(page: Page, query: string) {
    await page.goto(`${PLAYGROUND}/geometry-alignment?${query}`);
    const root = page.getByTestId("chart");
    await expect
        .poll(() =>
            page.evaluate(() => {
                const stats = window.__chartsChart?.painter?.get("paint-stats");
                return (stats?.paints ?? 0) > 0 && !stats?.pending;
            }),
        )
        .toBe(true);
    await page.getByTestId("show-canvas").click();
    return root.locator('[data-charts-part="plot"]');
}

for (const [renderer, id] of [
    ["canvas", "grouped-bars"],
    ["webgl", "grouped-bars"],
    ["webgl", "stacked-areas"],
    ["worker", "stacked-areas"],
] as const) {
    test(`${renderer}, ${id}: the theme's colours, the system colours under forced colours, and back`, async ({
        page,
    }) => {
        await page.emulateMedia({ colorScheme: "light", forcedColors: "none" });
        const plot = await open(
            page,
            `case=${id}&renderer=${renderer}&look=theme`,
        );
        const authored = await Promise.all(
            SERIES.map((n) => resolved(page, `var(--palette-series-${n})`)),
        );
        const count = async (colour: string) =>
            (await colours(page, plot)).counts[colour] ?? 0;
        for (const colour of authored)
            expect(await count(colour)).toBeGreaterThan(200);

        await page.emulateMedia({
            colorScheme: "light",
            forcedColors: "active",
        });
        // the app's theme maps the series to system colours: what the SVG parts show
        const forced = await Promise.all(
            SERIES.map((n) => resolved(page, `var(--palette-series-${n})`)),
        );
        expect(forced).toEqual(
            await Promise.all(
                ["CanvasText", "LinkText"].map((name) => resolved(page, name)),
            ),
        );
        expect(forced).not.toEqual(authored);
        for (const colour of forced) {
            await expect.poll(() => count(colour)).toBeGreaterThan(200);
        }
        for (const colour of authored) expect(await count(colour)).toBe(0);

        await page.emulateMedia({ colorScheme: "light", forcedColors: "none" });
        for (const colour of authored) {
            await expect.poll(() => count(colour)).toBeGreaterThan(200);
        }
    });
}

// the worker painter draws no bars: its case is the areas
for (const [renderer, id] of [
    ["canvas", "grouped-bars"],
    ["webgl", "grouped-bars"],
    ["worker", "stacked-areas"],
] as const) {
    test(`${renderer}: with no colour token, the marks take the text colour the layer inherits, in light, in dark and under a scoped class`, async ({
        page,
    }) => {
        await page.emulateMedia({ colorScheme: "light", forcedColors: "none" });
        const plot = await open(
            page,
            `case=${id}&renderer=${renderer}&look=inherited`,
        );
        const layer = page.getByTestId("chart").locator("canvas").first();
        // no colour token reaches the layer: its colour is the page's text colour
        expect(
            await layer.evaluate((element) => {
                const style = getComputedStyle(element);
                return [
                    "",
                    "series-one-",
                    "series-two-",
                    "series-1-",
                    "series-2-",
                ]
                    .map((scope) =>
                        style.getPropertyValue(`--charts-${scope}color`).trim(),
                    )
                    .filter((value) => value !== "");
            }),
        ).toEqual([]);
        const inherited = async () => {
            const [r, g, b] =
                (
                    await layer.evaluate(
                        (element) => getComputedStyle(element).color,
                    )
                ).match(/\d+/g) ?? [];
            return `${r},${g},${b}`;
        };
        const count = async (colour: string) =>
            (await colours(page, plot)).counts[colour] ?? 0;
        const light = await inherited();
        expect(await count(light)).toBeGreaterThan(200);

        await page.emulateMedia({ colorScheme: "dark", forcedColors: "none" });
        const dark = await inherited();
        expect(dark).not.toBe(light);
        await expect.poll(() => count(dark)).toBeGreaterThan(200);
        expect(await count(light)).toBe(0);

        // a theme scoped to a part of the page: a class on an ancestor of the layer
        await page.addStyleTag({
            content: ".scoped-ink { color: rgb(12, 120, 200); }",
        });
        await page
            .getByTestId("chart")
            .evaluate((element) => element.classList.add("scoped-ink"));
        expect(await inherited()).toBe("12,120,200");
        await expect.poll(() => count("12,120,200")).toBeGreaterThan(200);
        expect(await count(dark)).toBe(0);
    });
}

for (const [renderer, query] of [
    ["canvas", "case=curves&only=two"],
    ["webgl", "case=curves&only=two"],
    ["webgl", "case=curves&only=one"],
    ["webgl", "case=lines&only=one"],
    ["worker", "case=curves&only=two"],
] as const) {
    test(`${renderer}, ${query}: a translucent stroke is blended once per pixel, joins and ends too`, async ({
        page,
    }) => {
        await page.emulateMedia({ colorScheme: "light", forcedColors: "none" });
        const plot = await open(
            page,
            `${query}&renderer=${renderer}&look=translucent`,
        );
        const { ink, inked } = await colours(page, plot);
        // half-transparent red on white: half the ink, never the three quarters of two layers
        expect(inked).toBeGreaterThan(2000);
        expect(ink).toBeLessThan(0.56);
    });
}

test("canvas, webgl and worker draw a line's dash on the same pixels", async ({
    page,
}) => {
    await page.emulateMedia({ colorScheme: "light", forcedColors: "none" });
    const shots: Record<string, string> = {};
    const inked: Record<string, number> = {};
    for (const renderer of ["canvas", "webgl", "worker"]) {
        for (const look of ["solid", "dashed"]) {
            const plot = await open(
                page,
                `case=lines&only=one&renderer=${renderer}&look=${look}`,
            );
            inked[`${renderer} ${look}`] = (await colours(page, plot)).inked;
            if (look === "dashed") shots[renderer] = await screenshotOf(plot);
        }
    }
    console.log("dash ink", JSON.stringify(inked));
    for (const renderer of ["canvas", "webgl", "worker"]) {
        const solid = inked[`${renderer} solid`] as number;
        const dashed = inked[`${renderer} dashed`] as number;
        expect(solid).toBeGreaterThan(500);
        // 6 on, 4 off: about six tenths of the ink, never the whole line
        expect(dashed).toBeLessThan(solid * 0.8);
        expect(dashed).toBeGreaterThan(solid * 0.4);
    }
    for (const renderer of ["webgl", "worker"]) {
        const compared = await compareStrokes(
            page,
            shots.canvas as string,
            shots[renderer] as string,
            0,
            "columns",
            2,
        );
        console.log(`dash canvas ~ ${renderer}`, JSON.stringify(compared));
        // the dashes start and end where the canvas' do, within a pixel of anti-aliasing (a
        // solid line, or a dash out of phase, puts ink 2 pixels into a 4 pixel gap)
        expect(compared.distance).toBeLessThanOrEqual(1);
    }
});

for (const [renderer, id] of [
    ["canvas", "grouped-bars"],
    ["webgl", "grouped-bars"],
    ["worker", "stacked-areas"],
] as const) {
    test(`${renderer}: a light-dark() colour follows the canvas' colour scheme`, async ({
        page,
    }) => {
        await page.emulateMedia({ colorScheme: "light", forcedColors: "none" });
        const plot = await open(
            page,
            `case=${id}&renderer=${renderer}&look=light-dark`,
        );
        const count = async (colour: string) =>
            (await colours(page, plot)).counts[colour] ?? 0;
        expect(await count("255,0,0")).toBeGreaterThan(200);
        expect(await count("0,0,255")).toBe(0);
        expect(
            await page.evaluate(
                () => window.__chartsChart?.painter?.get("unsupported") ?? [],
            ),
        ).toEqual([]);

        await page.emulateMedia({ colorScheme: "dark", forcedColors: "none" });
        await expect.poll(() => count("0,0,255")).toBeGreaterThan(200);
        expect(await count("255,0,0")).toBe(0);
    });
}
