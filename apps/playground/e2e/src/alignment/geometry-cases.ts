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
    /**
     * the reason WebGL and the worker leave the case's series out (`get("unsupported")`): they
     * must list every one with it, and draw none
     */
    readonly unsupported?: string;
    /** the painters that leave it out (`unsupported`); default: WebGL and the worker */
    readonly unsupportedBy?: readonly Renderer[];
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
    // precision: two years of milliseconds, ten seconds of them on screen
    { id: "time-seconds", part: "area" },
    // a log axis: an area, steps and a smooth curve, straight in pixels
    { id: "log-lines", part: "line", centres: false },
    // points on a band axis: each in the middle of its category's band (Issue #18)
    { id: "band-line", part: "line" },
    { id: "band-lines", part: "line", centres: false },
    { id: "band-area", part: "area" },
    // three series' points share each category's columns: several blocks of ink per column, so
    // an edge column lit for one block only moves the column's centre by pixels (as the piled
    // bars below, seen at a fractional ratio); their edges are held by the distance
    { id: "band-scatter", part: "plot", centres: false },
    // a line over the bars of the same categories (a bar's part: the worker draws no bars)
    { id: "band-mixed", part: "bar", centres: false },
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
    // every axis `reversed` (Issue #34): x from the right, a value y from the top, a band y
    // bottom-up; the painters must mirror as SVG does
    { id: "reversed-lines", part: "line", centres: false },
    { id: "reversed-lines", only: "two", part: "line" },
    { id: "reversed-areas", part: "area" },
    { id: "reversed-log-lines", part: "line", centres: false },
    { id: "reversed-band-line", part: "line" },
    { id: "reversed-stacked-bars", part: "bar", centres: false },
    { id: "reversed-horizontal-bars", part: "bar", across: "rows" },
    // two-field series (Issue #57): an area from its base (a gap where the base has none), and
    // floating bars, some ending below their base
    { id: "range-area", part: "area" },
    { id: "range-bars", part: "bar" },
    // bars on a time axis (Issue #66): one per month, each as wide as its month; the worker
    // still lists bars as its own to leave out
    {
        id: "time-bars",
        part: "bar",
        unsupported: "bars",
        unsupportedBy: ["worker"],
    },
    // rules (Issue #58): error-bar stems from their base on a linear x, and a dumbbell's bars
    // on a band y axis, read across their rows
    { id: "rules", part: "rule" },
    { id: "rules-horizontal", part: "rule", across: "rows" },
    // bubbles (Issue #59): a radius per point, on the canvas; WebGL and the worker list them
    { id: "bubbles", part: "point", unsupported: "size" },
    // streamgraphs and bump charts (Issue #60): areas on a moving baseline, the largest in the
    // middle; ranks as monotone lines on a reversed axis, together and one alone for its centre
    { id: "stream-areas", part: "area" },
    { id: "bump-lines", part: "line", centres: false },
    { id: "bump-lines", only: "two", part: "line" },
    // a horizontal area (Issue #61): along y, a monotone curve with a gap, closed at the x axis'
    // zero; drawn by the canvas and the worker, listed by WebGL. Read across its rows; zoomed on
    // x, every row starts at the plot's clipped left edge, whose anti-aliasing a fractional ratio
    // weighs differently in the two layers, so its edges are held by the distance
    {
        id: "horizontal-area",
        part: "area",
        across: "rows",
        centres: false,
        unsupported: "orientation",
        unsupportedBy: ["webgl"],
    },
];

/** The painter of the red layer: the canvas', WebGL's, or the worker's. */
export type Renderer = "canvas" | "webgl" | "worker";

/**
 * The cases the worker painter claims: every mark but bars, and one bar case it must list as
 * left out.
 */
export const WORKER_CASES: readonly GeometryCase[] = CASES.filter(
    (entry) => entry.part !== "bar" || entry.unsupportedBy?.includes("worker"),
);

export const nameOf = ({ id, only }: GeometryCase) =>
    only ? `${id} (${only})` : id;

/**
 * Opens a case and compares its two layers, at rest and after a zoom: every solid pixel of one
 * within 1 device pixel of the other's ink, and the centres per column (or row) within 1 device
 * pixel at the 95th percentile. `label` names the run in the log (the numbers feed the reports).
 */
export async function checkGeometry(
    page: Page,
    {
        id,
        part,
        only,
        centres = true,
        across,
        unsupported,
        unsupportedBy = ["webgl", "worker"],
    }: GeometryCase,
    label: string,
    /** device pixels left out at the picture's edges (`compareStrokes`) */
    frame = 0,
    renderer: Renderer = "canvas",
): Promise<void> {
    await page.goto(
        `${PLAYGROUND}/geometry-alignment?case=${id}&renderer=${renderer}${
            only ? `&only=${only}` : ""
        }`,
    );
    const root = page.getByTestId("chart");
    await expect(root).toHaveAttribute("data-case", id);
    await expect(root).toHaveAttribute("data-renderer", renderer);
    /** the painter has drawn the view on screen (the worker answers a frame later) */
    const painted = () =>
        expect
            .poll(() =>
                page.evaluate(() => {
                    const stats =
                        window.__chartsChart?.painter?.get("paint-stats");
                    return (stats?.paints ?? 0) > 0 && !stats?.pending;
                }),
            )
            .toBe(true);
    await expect(
        root.locator(`[data-charts-part="${part}"]`).first(),
    ).toBeAttached();
    if (renderer !== "worker") {
        // (a canvas handed to a worker keeps its attributes: its size is the worker's)
        await expect(root.locator("canvas")).toHaveAttribute("width", /\d+/);
    }
    await painted();
    if (unsupported && unsupportedBy.includes(renderer)) {
        // every series listed with the reason, left out: nothing of the painter's to compare
        const listed = await page.evaluate(
            () => window.__chartsChart?.painter?.get("unsupported") ?? [],
        );
        const seriesIds = await page.evaluate(() =>
            (window.__chartsChart?.engine.get("view").series ?? []).map(
                (series) => series.seriesId,
            ),
        );
        expect(seriesIds.length).toBeGreaterThan(0);
        expect(listed).toEqual(
            seriesIds.map((seriesId) => ({
                seriesId,
                reason: unsupported,
                drawn: false,
            })),
        );
        return;
    }
    if (renderer !== "canvas") {
        // nothing the painter claims is left out
        expect(
            await page.evaluate(
                () =>
                    window.__chartsChart?.painter?.get("unsupported")?.length ??
                    0,
            ),
        ).toBe(0);
    }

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
    await painted();
    const zoomed = await alignment(page, 0, across, frame);
    console.log(`${label} zoomed`, JSON.stringify(zoomed));
    expect(zoomed.columns).toBeGreaterThan(0);
    expect(zoomed.distance).toBeLessThanOrEqual(1);
    if (centres) {
        expect(zoomed.centreOffset.p95).toBeLessThanOrEqual(1);
    }
}
