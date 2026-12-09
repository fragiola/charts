// The canvas renderer in the built playground (Q2): scatter-300k draws on a canvas with the core's
// hit-testing driving the SVG overlay (crosshair, tooltip, selected points), the theme switch
// repaints the canvas from the new tokens without a reload, and line-1m-canvas shows both token
// and paint function modes.
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import "../page-globals.ts";
import { PLAYGROUND } from "../../../../../scripts/ports.ts";

async function open(page: Page, scenario: string) {
    await page.goto(`${PLAYGROUND}/${scenario}`);
    await page.waitForFunction(() => window.__chartsFirstRender !== undefined);
    const root = page.getByTestId("chart");
    const plot = root.locator('[data-charts-part="plot"]');
    const box = await plot.boundingBox();
    if (!box) throw new Error("no plot box");
    return { root, plot, box };
}

/** A data point of a series, in the page's coordinates (from the engine's view). */
async function pointOf(page: Page, seriesIndex: number, index: number) {
    return page.evaluate(
        ([s, i]) => {
            const series = window.__chartsChart?.engine.get("view").series[s];
            if (!series) throw new Error("no series");
            return {
                seriesId: series.seriesId,
                px: series.points[i * 2] as number,
                py: series.points[i * 2 + 1] as number,
            };
        },
        [seriesIndex, index] as const,
    );
}

/** The canvas pixel (RGB) under a CSS position of the plot. */
async function canvasPixel(page: Page, x: number, y: number) {
    return page.evaluate(
        ([cx, cy]) => {
            const canvas = document.querySelector(
                '[data-charts-part="canvas"]',
            ) as HTMLCanvasElement;
            const scale = canvas.width / canvas.getBoundingClientRect().width;
            const context = canvas.getContext("2d") as CanvasRenderingContext2D;
            const [r, g, b] = context.getImageData(
                Math.floor(cx * scale),
                Math.floor(cy * scale),
                1,
                1,
            ).data;
            return `rgb(${r}, ${g}, ${b})`;
        },
        [x, y] as const,
    );
}

test.describe("scatter-300k: a headless canvas", () => {
    test("draws 300 k points on the canvas, with no axe violation", async ({
        page,
    }) => {
        const { root } = await open(page, "scatter-300k");
        const canvas = root.locator('[data-charts-part="canvas"]');
        await expect(canvas).toHaveAttribute("data-mode", "tokens");
        const stats = await page.evaluate(() =>
            window.__chartsChart?.painter?.get("paint-stats"),
        );
        expect(stats?.rasterPoints).toBe(300_000);
        // the canvas is under the plot, which takes the pointer
        expect(
            await canvas.evaluate(
                (element) => getComputedStyle(element).pointerEvents,
            ),
        ).toBe("none");
        const results = await new AxeBuilder({ page }).analyze();
        expect(results.violations).toEqual([]);
    });

    test("hover, click and shift-click hit the same points as the core, shown in the SVG layer", async ({
        page,
    }) => {
        const { root, box } = await open(page, "scatter-300k");
        const first = await pointOf(page, 0, 10);
        await page.mouse.move(box.x + first.px, box.y + first.py);
        const marker = root.locator('[data-charts-part="crosshair-marker"]');
        await expect(marker).toHaveAttribute("data-series-id", first.seriesId);
        await expect(page.getByTestId("tooltip")).toBeVisible();
        await page.mouse.click(box.x + first.px, box.y + first.py);
        const selected = root.locator(
            '[data-charts-part="selected-points"] [data-charts-part="point"]',
        );
        await expect(selected).toHaveCount(1);
        await expect(selected).toHaveAttribute("data-selected", "");
        await expect(selected).toHaveAttribute(
            "data-series-id",
            first.seriesId,
        );
        // the selected mark sits on the hovered point
        expect(Number(await selected.getAttribute("cx"))).toBeCloseTo(
            Number(await marker.getAttribute("cx")),
            3,
        );
        const second = await pointOf(page, 3, 20);
        await page.keyboard.down("Shift");
        await page.mouse.click(box.x + second.px, box.y + second.py);
        await page.keyboard.up("Shift");
        await expect(selected).toHaveCount(2);
        // clicking empty space clears it
        await page.mouse.click(box.x + 4, box.y + 4);
        await expect(selected).toHaveCount(0);
    });

    test("zooms and pans on canvas, with the overlay following", async ({
        page,
    }) => {
        const { root, box } = await open(page, "scatter-300k");
        const paints = () =>
            page.evaluate(
                () =>
                    window.__chartsChart?.painter?.get("paint-stats").paints ??
                    0,
            );
        const before = await paints();
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.wheel(0, -400);
        await expect(root).toHaveAttribute("data-zoomed", "");
        await expect.poll(paints).toBeGreaterThan(before);
        await page.mouse.dblclick(
            box.x + box.width / 2,
            box.y + box.height / 2,
        );
        await expect(root).not.toHaveAttribute("data-zoomed");
    });

    test("a theme switch repaints the canvas from the new tokens, without a reload", async ({
        page,
    }) => {
        await page.emulateMedia({ colorScheme: "light" });
        const { root } = await open(page, "scatter-300k");
        await page.evaluate(() => {
            (window as unknown as { marker: boolean }).marker = true;
        });
        // a point of the first cluster, its square's middle
        const point = await pointOf(page, 0, 10);
        const light = await canvasPixel(page, point.px, point.py);
        expect(light).toBe("rgb(37, 99, 235)");
        // the switch cycles system → light → dark
        await page.getByTestId("theme-switch").click();
        await page.getByTestId("theme-switch").click();
        await expect(page.locator("html")).toHaveAttribute(
            "data-theme",
            "dark",
        );
        await expect
            .poll(() => canvasPixel(page, point.px, point.py))
            .toBe("rgb(96, 165, 250)");
        expect(
            await page.evaluate(
                () => (window as unknown as { marker?: boolean }).marker,
            ),
        ).toBe(true);
        await expect(
            root.locator('[data-charts-part="canvas"]'),
        ).toBeAttached();
    });

    test("a forced-colours switch repaints the canvas in the system colours, without a reload", async ({
        page,
    }) => {
        await page.emulateMedia({ colorScheme: "light", forcedColors: "none" });
        const { root } = await open(page, "scatter-300k");
        await page.evaluate(() => {
            (window as unknown as { marker: boolean }).marker = true;
        });
        /** What the page resolves a system colour to, now. */
        const system = (name: string) =>
            page.evaluate((color) => {
                const probe = document.createElement("span");
                probe.style.color = color;
                document.body.append(probe);
                const resolved = getComputedStyle(probe).color;
                probe.remove();
                return resolved;
            }, name);
        const point = await pointOf(page, 0, 10);
        const authored = await canvasPixel(page, point.px, point.py);
        expect(authored).toBe("rgb(37, 99, 235)");
        // the app's theme maps the first series to CanvasText under forced colours
        await page.emulateMedia({
            colorScheme: "light",
            forcedColors: "active",
        });
        const forced = await system("CanvasText");
        expect(forced).not.toBe(authored);
        await expect
            .poll(() => canvasPixel(page, point.px, point.py))
            .toBe(forced);
        // the mapping is the app's: the SVG parts read the same variable
        expect(
            await page.evaluate(() =>
                getComputedStyle(document.documentElement)
                    .getPropertyValue("--palette-series-1")
                    .trim(),
            ),
        ).toBe("CanvasText");
        await expect(
            root.locator('[data-charts-part="canvas"]'),
        ).toBeAttached();
        // and back, to the authored colour
        await page.emulateMedia({ colorScheme: "light", forcedColors: "none" });
        await expect
            .poll(() => canvasPixel(page, point.px, point.py))
            .toBe(authored);
        expect(
            await page.evaluate(
                () => (window as unknown as { marker?: boolean }).marker,
            ),
        ).toBe(true);
    });
});

test.describe("scatter-300k: the crosshair on a canvas of its own", () => {
    test("paints the hovered point's ring, changes no DOM node per move, and keeps the tooltip", async ({
        page,
    }) => {
        const { root, box } = await open(page, "scatter-300k?crosshair=canvas");
        const overlay = root.locator('[data-charts-part="crosshair-canvas"]');
        await expect(overlay).toHaveAttribute("aria-hidden", "true");
        // over the plot, and it takes no pointer: the plot keeps the gestures
        expect(
            await overlay.evaluate(
                (node) =>
                    node.previousElementSibling?.getAttribute(
                        "data-charts-part",
                    ) === "plot" && getComputedStyle(node).pointerEvents,
            ),
        ).toBe("none");
        /** how many of the overlay's pixels are painted, and where their middle is */
        const painted = () =>
            overlay.evaluate((node) => {
                const canvas = node as HTMLCanvasElement;
                const context = canvas.getContext(
                    "2d",
                ) as CanvasRenderingContext2D;
                const { data, width } = context.getImageData(
                    0,
                    0,
                    canvas.width,
                    canvas.height,
                );
                const scale =
                    canvas.width / canvas.getBoundingClientRect().width;
                let count = 0;
                let sumX = 0;
                let sumY = 0;
                for (let i = 3; i < data.length; i += 4) {
                    if (data[i] === 0) continue;
                    const pixel = (i - 3) / 4;
                    count += 1;
                    sumX += pixel % width;
                    sumY += Math.floor(pixel / width);
                }
                return {
                    count,
                    x: count ? sumX / count / scale : 0,
                    y: count ? sumY / count / scale : 0,
                };
            });
        expect((await painted()).count).toBe(0);

        const point = await pointOf(page, 0, 0);
        await page.mouse.move(box.x + point.px, box.y + point.py);
        await expect(root.getByTestId("tooltip")).toBeVisible();
        // no SVG crosshair: the ring is on the canvas, around the hovered point
        await expect(
            root.locator('[data-charts-part="crosshair"]'),
        ).toHaveCount(0);
        const target = await page.evaluate(
            () => window.__chartsChart?.engine.get("hover")?.target,
        );
        if (!target) throw new Error("no hover target");
        const ring = await painted();
        expect(ring.count).toBeGreaterThan(20);
        expect(Math.abs(ring.x - target.px)).toBeLessThan(1.5);
        expect(Math.abs(ring.y - target.py)).toBeLessThan(1.5);

        // a move changes the canvas and the tooltip, and no node of the plot
        const plotHtml = () =>
            root
                .locator('[data-charts-part="plot"]')
                .evaluate((node) => node.outerHTML);
        const before = await plotHtml();
        const other = await pointOf(page, 1, 0);
        await page.mouse.move(box.x + other.px, box.y + other.py);
        await expect
            .poll(async () => {
                const next = await painted();
                return Math.abs(next.x - ring.x) + Math.abs(next.y - ring.y);
            })
            .toBeGreaterThan(1);
        expect(await plotHtml()).toBe(before);

        // the pointer leaves: the canvas is empty again
        await page.mouse.move(2, 2);
        await expect.poll(async () => (await painted()).count).toBe(0);
    });
});

test.describe("line-1m-canvas", () => {
    test("draws the lines in token mode, and in the app's paint function on request", async ({
        page,
    }) => {
        await page.emulateMedia({ colorScheme: "light" });
        const { root } = await open(page, "line-1m-canvas");
        const canvas = root.locator('[data-charts-part="canvas"]');
        await expect(canvas).toHaveAttribute("data-mode", "tokens");
        // no SVG path for the lines: they are on the canvas
        await expect(root.locator('[data-charts-part="line"]')).toHaveCount(0);
        const inked = () =>
            canvas.evaluate((element) => {
                const target = element as HTMLCanvasElement;
                const { data } = (
                    target.getContext("2d") as CanvasRenderingContext2D
                ).getImageData(0, 0, target.width, target.height);
                let count = 0;
                for (let i = 3; i < data.length; i += 4) {
                    if ((data[i] as number) > 0) count++;
                }
                return count;
            });
        const tokens = await inked();
        expect(tokens).toBeGreaterThan(1000);
        await page.getByTestId("paint-mode").click();
        await expect(canvas).toHaveAttribute("data-mode", "paint");
        // the glow covers more pixels than the bare lines
        await expect.poll(inked).toBeGreaterThan(tokens * 1.5);
    });
});
