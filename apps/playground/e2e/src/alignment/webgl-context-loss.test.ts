// The WebGL painter through a lost context (Issue #14): the browser takes the context away
// (`WEBGL_lose_context`, what a driver reset or a tab kept in the background does), the canvas
// goes blank, the context comes back, and the painter builds its programs, uploads the values
// again and repaints the same picture: every mark where the SVG has it, by the alignment rule.
import { expect, test } from "@playwright/test";
import "../page-globals.ts";
import { PLAYGROUND } from "../../../../../scripts/ports.ts";
import { alignment, compareStrokes, screenshotOf } from "./pixels.ts";

test.use({ colorScheme: "light" });

for (const id of [
    "lines",
    "stacked-areas",
    "grouped-bars",
    "scatter-circles",
]) {
    test(`${id}: lost, restored, repainted where it was`, async ({ page }) => {
        await page.goto(
            `${PLAYGROUND}/geometry-alignment?case=${id}&renderer=webgl`,
        );
        const root = page.getByTestId("chart");
        await expect(root).toHaveAttribute("data-renderer", "webgl");
        const stats = () =>
            page.evaluate(() => {
                const painter = window.__chartsChart?.painter;
                const read = painter?.get("paint-stats");
                return {
                    paints: read?.paints ?? 0,
                    losses: read?.contextLosses ?? 0,
                    uploads: read?.uploads ?? 0,
                };
            });
        await expect
            .poll(async () => (await stats()).paints)
            .toBeGreaterThan(0);
        const before = await stats();
        const plot = root.locator('[data-charts-part="plot"]');
        await page.getByTestId("show-canvas").click();
        const first = await screenshotOf(plot);

        // lose it: the canvas is blank, and nothing throws
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));
        const canvas = root.locator("canvas");
        await canvas.evaluate((node) => {
            const context = (node as HTMLCanvasElement).getContext("webgl2");
            const extension = context?.getExtension("WEBGL_lose_context");
            if (!extension) throw new Error("no WEBGL_lose_context");
            (window as unknown as { __lose: typeof extension }).__lose =
                extension;
            extension.loseContext();
        });
        await expect.poll(async () => (await stats()).losses).toBe(1);
        expect(
            await canvas.evaluate((node) =>
                (node as HTMLCanvasElement)
                    .getContext("webgl2")
                    ?.isContextLost(),
            ),
        ).toBe(true);
        // a view change while it is lost draws nothing, and is not forgotten
        const box = await plot.boundingBox();
        if (!box) throw new Error("no plot box");
        await page.mouse.move(box.x + box.width * 0.4, box.y + box.height / 2);
        await page.mouse.wheel(0, -100);
        await expect(root).toHaveAttribute("data-zoomed", "");
        await expect(root).not.toHaveAttribute("data-zooming");
        await page.mouse.move(0, 0);
        const lost = await screenshotOf(plot);
        // (the frame's rounded corners are in the plot's box: its outer pixels are left out)
        const blank = await compareStrokes(page, lost, lost, 0, "columns", 12);
        expect(blank.columns).toBe(0);
        expect((await stats()).paints).toBe(before.paints);

        // restore it: new programs, the values uploaded again, the zoomed view painted
        await page.evaluate(() =>
            (
                window as unknown as {
                    __lose: { restoreContext(): void };
                }
            ).__lose.restoreContext(),
        );
        await expect
            .poll(async () => (await stats()).paints)
            .toBeGreaterThan(before.paints);
        const after = await stats();
        expect(after.uploads).toBeGreaterThan(before.uploads);
        const restored = await screenshotOf(plot);
        expect(
            (await compareStrokes(page, restored, restored)).columns,
        ).toBeGreaterThan(0);
        expect(restored).not.toBe(first);
        await page.getByTestId("show-both").click();
        const zoomed = await alignment(page);
        console.log(`context loss ${id}`, JSON.stringify(zoomed));
        expect(zoomed.columns).toBeGreaterThan(0);
        expect(zoomed.distance).toBeLessThanOrEqual(1);
        expect(errors).toEqual([]);
    });
}
