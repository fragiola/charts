// The cases of the geometry alignment and their check, shared by the suite at whole device pixel
// ratios (emulated: `geometry-alignment.test.ts`) and the one at a fractional ratio (a browser
// started at it: `fractional-alignment.test.ts`).
import { expect, type Page } from "@playwright/test";
import "../page-globals.ts";
import { PLAYGROUND } from "../../../../../scripts/ports.ts";
import { alignment } from "./pixels.ts";

export interface GeometryCase {
    readonly id: string;
    readonly part: string;
    readonly only?: string;
    readonly centres?: boolean;
    readonly across?: "columns" | "rows";
}

export const CASES: readonly GeometryCase[] = [
    { id: "stacked-areas", part: "area" },
    { id: "expand-areas", part: "area" },
    // five lines in one picture: their ink must coincide; a column's centre over five strokes
    // moves with each stroke's anti-aliasing weight, so centres are compared one curve at a time
    { id: "curves", part: "line", centres: false },
    { id: "curves", only: "one", part: "line" },
    { id: "curves", only: "two", part: "line" },
    { id: "curves", only: "three", part: "line" },
    { id: "curves", only: "four", part: "line" },
    { id: "curves", only: "five", part: "line" },
    // three straight lines together, then one alone for its centre
    { id: "lines", part: "line", centres: false },
    { id: "lines", only: "two", part: "line" },
    { id: "scatter-squares", part: "plot" },
    { id: "scatter-circles", part: "point" },
    { id: "grouped-bars", part: "bar" },
    // piled bars: the faint middle layer leaves two blocks of ink per column, and a block's
    // edge snapped by half a pixel far from the column's centre moves that centre by more than
    // the edge moved; their edges are held by the distance, inner ones included
    { id: "stacked-bars", part: "bar", centres: false },
    { id: "expand-bars", part: "bar", centres: false },
    // bars along x: a bar's centre is read across its rows
    { id: "horizontal-bars", part: "bar", across: "rows" },
    { id: "horizontal-stacked-bars", part: "bar", centres: false },
];

export const nameOf = ({ id, only }: GeometryCase) =>
    only ? `${id} (${only})` : id;

/**
 * Opens a case and compares its two layers, at rest and after a zoom: every solid pixel of one
 * within 1 device pixel of the other's ink, and the centres per column (or row) within 1 device
 * pixel at the 95th percentile. `label` names the run in the log (the numbers feed the reports).
 */
export async function checkGeometry(
    page: Page,
    { id, part, only, centres = true, across }: GeometryCase,
    label: string,
    /** device pixels left out at the picture's edges (`compareStrokes`) */
    frame = 0,
): Promise<void> {
    await page.goto(
        `${PLAYGROUND}/geometry-alignment?case=${id}${only ? `&only=${only}` : ""}`,
    );
    const root = page.getByTestId("chart");
    await expect(root).toHaveAttribute("data-case", id);
    await expect(
        root.locator(`[data-charts-part="${part}"]`).first(),
    ).toBeAttached();
    await expect(root.locator("canvas")).toHaveAttribute("width", /\d+/);
    await expect
        .poll(() =>
            page.evaluate(
                () =>
                    window.__chartsChart?.painter?.get("paint-stats").paints ??
                    0,
            ),
        )
        .toBeGreaterThan(0);

    const rest = await alignment(page, 0, across, frame);
    console.log(`${label} at rest`, JSON.stringify(rest));
    expect(rest.columns).toBeGreaterThan(0);
    expect(rest.distance).toBeLessThanOrEqual(1);
    if (centres) expect(rest.centreOffset.p95).toBeLessThanOrEqual(1);

    const box = await root.locator('[data-charts-part="plot"]').boundingBox();
    if (!box) throw new Error("no plot box");
    await page.mouse.move(box.x + box.width * 0.4, box.y + box.height / 2);
    for (let notch = 0; notch < 3; notch++) {
        await page.mouse.wheel(0, -100);
        await page.waitForTimeout(30);
    }
    await expect(root).toHaveAttribute("data-zoomed", "");
    await expect(root).not.toHaveAttribute("data-zooming");
    const zoomed = await alignment(page, 0, across, frame);
    console.log(`${label} zoomed`, JSON.stringify(zoomed));
    expect(zoomed.columns).toBeGreaterThan(0);
    expect(zoomed.distance).toBeLessThanOrEqual(1);
    if (centres) {
        expect(zoomed.centreOffset.p95).toBeLessThanOrEqual(1);
    }
}
