// The alignment at a fractional device pixel ratio (Issues #13, #14): every v1 mark on the canvas,
// in WebGL and in the worker against the SVG, by the rule of `geometry-alignment.test.ts`, in a
// browser started at 1.5 device pixels per CSS pixel. Not emulated: an emulated ratio scales a page laid out at ratio 1, so a canvas
// at an odd CSS pixel sits half a device pixel off the grid and is resampled, which no real
// fractional screen does. At a real one the browser lays the canvas out on whole device pixels,
// and the painter takes that very size for its backing store (`device-pixel-content-box`), so no
// pixel of the canvas is resampled.
import { test as base, expect, type Page } from "@playwright/test";
import "../page-globals.ts";
import { PLAYGROUND } from "../../../../../scripts/ports.ts";
import {
    CASES,
    checkGeometry,
    nameOf,
    WORKER_CASES,
} from "./geometry-cases.ts";
import { alignment } from "./pixels.ts";

const RATIO = 1.5;
/**
 * The plot's box is not whole in device pixels here, so its screenshot rounds the frame's border
 * in at the edges: two device pixels are left out all around.
 */
const FRAME = 2;

base.use({
    launchOptions: {
        args: [
            `--force-device-scale-factor=${RATIO}`,
            // 1280 × 720 CSS pixels, as the other suites
            "--window-size=1280,720",
        ],
    },
});

// a page of the window's own size and ratio: nothing emulated (a context with a viewport would
// emulate its ratio)
const test = base.extend({
    page: async ({ browser }, use) => {
        const context = await browser.newContext({
            viewport: null,
            // (the project's device preset names a ratio: none here)
            deviceScaleFactor: undefined,
            colorScheme: "light",
        });
        await use(await context.newPage());
        await context.close();
    },
});

/** The painter's canvas has the size the browser laid it out at, at rest and through resizes. */
async function storeFollowsDeviceBox(page: Page, renderer: string) {
    await page.goto(
        `${PLAYGROUND}/geometry-alignment?case=curves&renderer=${renderer}`,
    );
    const canvas = page.getByTestId("chart").locator("canvas");
    await expect(canvas).toHaveAttribute("width", /\d+/);
    expect(await page.evaluate(() => window.devicePixelRatio)).toBe(RATIO);
    const measure = () =>
        canvas.evaluate(
            (node) =>
                new Promise<{
                    device: number[];
                    store: number[];
                    css: number[];
                }>((resolve) => {
                    const element = node as HTMLCanvasElement;
                    const observer = new ResizeObserver((entries) => {
                        const box = entries[0]?.devicePixelContentBoxSize?.[0];
                        observer.disconnect();
                        const rect = element.getBoundingClientRect();
                        resolve({
                            device: [box?.inlineSize ?? 0, box?.blockSize ?? 0],
                            store: [element.width, element.height],
                            css: [rect.width, rect.height],
                        });
                    });
                    observer.observe(element, {
                        box: "device-pixel-content-box",
                    });
                }),
        );
    const first = await measure();
    expect(first.store).toEqual(first.device);
    // and it follows a resize, to the pixel: widths that are not whole in device pixels
    const frame = page.getByTestId("chart");
    for (const width of [701, 702.3, 703.7, 704.5]) {
        await frame.evaluate((node, value) => {
            (node as HTMLElement).style.width = `${value}px`;
        }, width);
        await expect
            .poll(async () => {
                const now = await measure();
                return (
                    // (the frame's border is inside the width set)
                    Math.abs((now.css[0] ?? 0) - width) < 2 &&
                    now.store[0] === now.device[0] &&
                    now.store[1] === now.device[1]
                );
            })
            .toBe(true);
    }
}

test.describe(`alignment at a device pixel ratio of ${RATIO}`, () => {
    // (the worker's canvas is not the page's to measure: its alignment cases below hold it)
    for (const renderer of ["canvas", "webgl"] as const) {
        test(`the ${renderer} painter's backing store is its canvas' own box in device pixels, never a resampled size`, async ({
            page,
        }) => {
            await storeFollowsDeviceBox(page, renderer);
        });
    }

    for (const { renderer, cases } of [
        { renderer: "canvas", cases: CASES },
        { renderer: "webgl", cases: CASES },
        { renderer: "worker", cases: WORKER_CASES },
    ] as const) {
        for (const entry of cases) {
            const name = nameOf(entry);
            test(`${name}: ${renderer} and SVG coincide within 1 device pixel, at rest and zoomed`, async ({
                page,
            }) => {
                await checkGeometry(
                    page,
                    entry,
                    `${name} ${renderer} DPR ${RATIO}`,
                    FRAME,
                    renderer,
                );
            });
        }
    }

    test("a downsampled line: canvas and SVG strokes coincide within 1 device pixel, at rest and zoomed", async ({
        page,
    }) => {
        await page.goto(`${PLAYGROUND}/hybrid-alignment`);
        const root = page.getByTestId("chart");
        await expect(root.locator('[data-charts-part="line"]')).toHaveAttribute(
            "d",
            /^M/,
        );
        await expect(root.locator("canvas")).toHaveAttribute("width", /\d+/);
        const rest = await alignment(page, 0, "columns", FRAME);
        console.log(`hybrid DPR ${RATIO} at rest`, JSON.stringify(rest));
        expect(rest.columns).toBeGreaterThan(0);
        expect(rest.distance).toBeLessThanOrEqual(1);
        expect(rest.centreOffset.p95).toBeLessThanOrEqual(1);
        const box = await root
            .locator('[data-charts-part="plot"]')
            .boundingBox();
        if (!box) throw new Error("no plot box");
        await page.mouse.move(box.x + box.width * 0.4, box.y + box.height / 2);
        for (let notch = 0; notch < 6; notch++) {
            await page.mouse.wheel(0, -100);
            await page.waitForTimeout(30);
        }
        await expect(root).toHaveAttribute("data-zoomed", "");
        await expect(root).not.toHaveAttribute("data-zooming");
        const zoomed = await alignment(page, 0, "columns", FRAME);
        console.log(`hybrid DPR ${RATIO} zoomed`, JSON.stringify(zoomed));
        expect(zoomed.distance).toBeLessThanOrEqual(1);
        expect(zoomed.centreOffset.p95).toBeLessThanOrEqual(1);
    });
});
