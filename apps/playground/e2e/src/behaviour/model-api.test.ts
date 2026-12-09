// Q5 in the built playground: the model API used as an app would, each scenario through `run`,
// `subscribe`, `dispatch` and middleware only. Synced charts, the URL, undo, tool calls, a
// cross-filter, and a live feed replacing the data under the hover, the selection and the focus.
import { expect, type Locator, type Page, test } from "@playwright/test";
import { PLAYGROUND } from "../../../../../scripts/ports.ts";

async function ready(chart: Locator) {
    await expect(
        chart.locator('[data-charts-part="line"]').first(),
    ).toHaveAttribute("d", /^M/);
    const plot = chart.locator('[data-charts-part="plot"]');
    const box = await plot.boundingBox();
    if (!box) throw new Error("no plot box");
    return { plot, x: box.x + box.width / 2, y: box.y + box.height / 2, box };
}

async function wheelZoom(page: Page, x: number, y: number) {
    await page.mouse.move(x, y);
    await page.mouse.wheel(0, -400);
}

async function brush(
    page: Page,
    box: { x: number; y: number; width: number; height: number },
    from: number,
    to: number,
) {
    const y = box.y + box.height / 2;
    await page.keyboard.down("Shift");
    await page.mouse.move(box.x + box.width * from, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * to, y, { steps: 6 });
    await page.mouse.up();
    await page.keyboard.up("Shift");
}

test.describe("synced-charts", () => {
    test("two charts and a third sync zoom and hover by value, with no shared layout", async ({
        page,
    }) => {
        await page.goto(`${PLAYGROUND}/synced-charts`);
        const charts = [0, 1, 2].map((index) =>
            page.getByTestId(`chart-${index}`),
        );
        const wiring = [0, 1, 2].map((index) =>
            page.getByTestId(`commits-${index}`),
        );
        const first = await ready(charts[0] as Locator);
        const boxes = [];
        for (const chart of charts) boxes.push((await ready(chart)).box);
        // no shared layout: the third chart is narrower, the second has wider margins
        expect(boxes[2]?.width).toBeLessThan((boxes[0]?.width ?? 0) * 0.8);

        await wheelZoom(page, first.x, first.y);
        for (const chart of charts) {
            await expect(
                chart.locator('[data-charts-part="plot"]'),
            ).toHaveAttribute("data-zoomed", "");
        }
        // its steps transient on the others too, then one final commit
        const commits = wiring[2] as Locator;
        await expect
            .poll(async () => Number(await commits.getAttribute("data-final")))
            .toBeGreaterThanOrEqual(1);
        expect(
            Number(await commits.getAttribute("data-transient")),
        ).toBeGreaterThan(0);
        // the same time domain on all three, by value
        const domain = await (wiring[0] as Locator).getAttribute("data-domain");
        expect(domain).toMatch(/^\d+(\.\d+)?,\d+(\.\d+)?$/);
        for (const entry of wiring) {
            await expect(entry).toHaveAttribute("data-domain", domain ?? "");
        }

        // the crosshair: the same time on every chart, at each chart's own pixel
        await page.mouse.move(first.x + 40, first.y);
        for (const chart of charts) {
            await expect(
                chart.locator('[data-charts-part="crosshair"]'),
            ).toBeAttached();
        }
        const time = await (wiring[0] as Locator).getAttribute(
            "data-hover-time",
        );
        expect(time).toMatch(/^\d+$/);
        const pixels: string[] = [];
        for (const entry of wiring) {
            await expect(entry).toHaveAttribute("data-hover-time", time ?? "");
            pixels.push((await entry.getAttribute("data-hover-pixel")) ?? "");
        }
        expect(pixels[1]).not.toBe(pixels[0]);
        expect(pixels[2]).not.toBe(pixels[0]);
        // the drawn line is where each chart has that time
        for (const [index, chart] of charts.entries()) {
            const x = await chart
                .locator('[data-charts-part="crosshair-line"]')
                .getAttribute("x1");
            expect(Math.round(Number(x))).toBe(Number(pixels[index]));
        }

        // and the other way: the narrow chart leads
        const third = await ready(charts[2] as Locator);
        await page.mouse.move(third.x - 60, third.y);
        await expect
            .poll(() => (wiring[2] as Locator).getAttribute("data-hover-time"))
            .not.toBe(time);
        const led = await (wiring[2] as Locator).getAttribute(
            "data-hover-time",
        );
        await expect(wiring[0] as Locator).toHaveAttribute(
            "data-hover-time",
            led ?? "",
        );
        await expect(wiring[1] as Locator).toHaveAttribute(
            "data-hover-time",
            led ?? "",
        );

        // the pointer leaves: every crosshair goes
        await page.mouse.move(2, 2);
        for (const chart of charts) {
            await expect(
                chart.locator('[data-charts-part="crosshair"]'),
            ).toHaveCount(0);
        }
    });

    test("the shared controlled viewport works too", async ({ page }) => {
        await page.goto(`${PLAYGROUND}/synced-charts`);
        await page.getByTestId("sync-mode").selectOption("controlled");
        const charts = [0, 1, 2].map((index) =>
            page.getByTestId(`chart-${index}`),
        );
        const second = await ready(charts[1] as Locator);
        await wheelZoom(page, second.x, second.y);
        for (const chart of charts) {
            await expect(
                chart.locator('[data-charts-part="plot"]'),
            ).toHaveAttribute("data-zoomed", "");
        }
    });
});

test.describe("url-state", () => {
    test("the URL follows the chart, a reload restores it, back and forward work", async ({
        page,
    }) => {
        await page.goto(`${PLAYGROUND}/url-state`);
        const chart = page.getByTestId("chart");
        const { plot, x, y } = await ready(chart);
        await chart
            .locator('[data-charts-part="legend-item"][data-series-id="day-2"]')
            .click();
        await expect(page).toHaveURL(/hidden=day-2/);
        await wheelZoom(page, x, y);
        await expect(page).toHaveURL(/view=time%3A/);
        await plot.focus();
        // the series, its first point, then the selection
        await page.keyboard.press("ArrowRight");
        await page.keyboard.press("Enter");
        await page.keyboard.press("Enter");
        await expect(page).toHaveURL(/select=day-1\.\d+/);

        await page.reload();
        const again = await ready(page.getByTestId("chart"));
        await expect(again.plot).toHaveAttribute("data-zoomed", "");
        await expect(
            page
                .getByTestId("chart")
                .locator(
                    '[data-charts-part="legend-item"][data-series-id="day-2"]',
                ),
        ).toHaveAttribute("data-hidden", "");
        await expect(
            page
                .getByTestId("chart")
                .locator(
                    '[data-charts-part="selected-points"] [data-charts-part="point"]',
                ),
        ).toHaveCount(1);

        await page.goBack();
        await expect(page).not.toHaveURL(/select=/);
        await expect(
            page
                .getByTestId("chart")
                .locator(
                    '[data-charts-part="selected-points"] [data-charts-part="point"]',
                ),
        ).toHaveCount(0);
        await page.goForward();
        await expect(
            page
                .getByTestId("chart")
                .locator(
                    '[data-charts-part="selected-points"] [data-charts-part="point"]',
                ),
        ).toHaveCount(1);
    });

    test("an untrusted URL is refused with its code, never thrown", async ({
        page,
    }) => {
        await page.goto(`${PLAYGROUND}/url-state?select=day-1.-4`);
        await ready(page.getByTestId("chart"));
        await expect(page.getByTestId("url-refusal")).toHaveText(
            /invalid_payload|not_found|refused/,
        );
    });
});

test.describe("undo", () => {
    test("undo and redo restore the viewport, the brush and the selection; a gesture is one step", async ({
        page,
    }) => {
        await page.goto(`${PLAYGROUND}/undo`);
        const chart = page.getByTestId("chart");
        const { plot, x, y, box } = await ready(chart);
        const steps = page.getByTestId("steps");
        await wheelZoom(page, x, y);
        await expect(plot).toHaveAttribute("data-zoomed", "");
        await expect(steps).toHaveText("1 steps");
        await brush(page, box, 0.3, 0.5);
        await expect(
            chart.locator('[data-charts-part="brush"]'),
        ).toBeAttached();
        await expect(steps).toHaveText("2 steps");
        await plot.focus();
        // the series, its first point, then the selection
        await page.keyboard.press("ArrowRight");
        await page.keyboard.press("Enter");
        await page.keyboard.press("Enter");
        const selected = chart.locator(
            '[data-charts-part="selected-points"] [data-charts-part="point"]',
        );
        await expect(selected).toHaveCount(1);
        await expect(steps).toHaveText("3 steps");

        await page.getByTestId("undo").click();
        await expect(selected).toHaveCount(0);
        await page.keyboard.press("Control+z");
        await expect(chart.locator('[data-charts-part="brush"]')).toHaveCount(
            0,
        );
        await page.getByTestId("undo").click();
        await expect(plot).not.toHaveAttribute("data-zoomed");
        await expect(page.getByTestId("undo")).toBeDisabled();

        await page.getByTestId("redo").click();
        await expect(plot).toHaveAttribute("data-zoomed", "");
        await page.keyboard.press("Control+Shift+z");
        await expect(
            chart.locator('[data-charts-part="brush"]'),
        ).toBeAttached();
    });
});

test.describe("ai-driven", () => {
    async function send(page: Page, text: string) {
        await page.getByTestId("envelope").fill(text);
        await page.getByTestId("send").click();
        return page.getByTestId("log").locator("li").first();
    }

    test("tool calls apply; malformed and refused ones come back with codes and paths", async ({
        page,
    }) => {
        await page.goto(`${PLAYGROUND}/ai-driven`);
        const chart = page.getByTestId("chart");
        const { plot } = await ready(chart);
        const q3 = JSON.stringify({
            command: "viewport.zoom",
            payload: {
                axisId: "time",
                domain: [Date.UTC(2025, 6, 1), Date.UTC(2025, 9, 1)],
            },
        });
        await expect(await send(page, q3)).toHaveText(/applied/);
        await expect(plot).toHaveAttribute("data-zoomed", "");
        const hide = (seriesId: string) =>
            JSON.stringify({ command: "series.hide", payload: { seriesId } });
        await expect(await send(page, hide("day-2"))).toHaveText(/applied/);
        await expect(await send(page, hide("day-1"))).toHaveText(
            /vetoed at \/seriesId/,
        );
        await expect(chart.locator('[data-charts-part="line"]')).toHaveCount(1);
        await expect(
            await send(
                page,
                JSON.stringify({
                    command: "viewport.zoom",
                    payload: { axisId: "time", domain: "Q3" },
                }),
            ),
        ).toHaveText(/invalid_payload at \/(payload\/)?domain/);
        await expect(
            await send(
                page,
                JSON.stringify({ command: "chart.delete", payload: {} }),
            ),
        ).toHaveText(/unknown_command/);
        await expect(await send(page, "zoom to Q3 please")).toHaveText(
            /invalid_json/,
        );
        await expect(
            await send(page, JSON.stringify({ command: "series.hide" })),
        ).toHaveText(/invalid_payload/);
    });
});

test.describe("cross-filter", () => {
    test("a brush filters the plain table and the bar chart", async ({
        page,
    }) => {
        await page.goto(`${PLAYGROUND}/cross-filter`);
        const chart = page.getByTestId("chart");
        const { box } = await ready(chart);
        const rows = page.getByTestId("month-table").locator("tbody tr");
        await expect(rows).toHaveCount(12);
        const bars = page
            .getByTestId("bar-chart")
            .locator('[data-charts-part="bar"]');
        const heights = () =>
            bars.evaluateAll((nodes) =>
                nodes.map((node) => Number(node.getAttribute("height"))),
            );
        await expect
            .poll(async () => (await heights()).filter((h) => h > 0).length)
            .toBe(12);
        await brush(page, box, 0.4, 0.6);
        await expect.poll(() => rows.count()).toBeLessThan(6);
        await expect
            .poll(async () => (await heights()).filter((h) => h > 0).length)
            .toBeLessThan(6);
        await expect
            .poll(() => rows.count())
            .toBe((await heights()).filter((h) => h > 0).length);
    });
});

test.describe("live-feed", () => {
    const ticksOf = async (page: Page) =>
        Number(
            await page.getByTestId("feed-status").getAttribute("data-ticks"),
        );
    /** Waits for the feed to append `count` more times. */
    async function ticks(page: Page, count: number) {
        const from = await ticksOf(page);
        await expect
            .poll(() => ticksOf(page), { timeout: 10_000 })
            .toBeGreaterThanOrEqual(from + count);
    }
    const endOf = async (page: Page) =>
        Number(await page.getByTestId("feed-follow").getAttribute("data-end"));

    test("the hover, the selection and the focus stay on their points while the feed appends and drops", async ({
        page,
    }) => {
        await page.goto(`${PLAYGROUND}/live-feed`);
        const chart = page.getByTestId("chart");
        const { plot, x, y } = await ready(chart);
        await ticks(page, 3);

        await page.mouse.move(x, y);
        await expect(page.getByTestId("tooltip")).toBeVisible();
        await page.mouse.move(x + 5, y);
        await expect(page.getByTestId("tooltip")).toBeVisible();

        await plot.focus();
        const selected = chart.locator(
            '[data-charts-part="selected-points"] [data-charts-part="point"]',
        );
        const indicator = page.getByTestId("focus-indicator");
        // the series, then its points: the first one in view is the oldest, and the feed may
        // drop it before the next key (the focus then waits on the series), so open it again
        await page.keyboard.press("ArrowRight");
        await expect(indicator).toHaveAttribute("data-level", "series");
        await expect(async () => {
            await page.keyboard.press("Enter");
            await page.keyboard.press("End");
            await expect(indicator).toHaveAttribute("data-level", "point", {
                timeout: 500,
            });
            expect(
                Number(await indicator.getAttribute("data-index")),
            ).toBeGreaterThan(990_000);
        }).toPass();
        // the last but one, selected
        await page.keyboard.press("ArrowLeft");
        await page.keyboard.press("Enter");
        await expect(selected).toHaveCount(1);
        await expect(page.getByTestId("focus-indicator")).toBeVisible();
        // read in one task of the page, so the three belong to one state of the data
        const read = () =>
            page.evaluate(() => {
                const attribute = (selector: string, name: string) =>
                    Number(
                        document.querySelector(selector)?.getAttribute(name),
                    );
                return {
                    selected: attribute(
                        '[data-charts-part="selected-points"] [data-charts-part="point"]',
                        "data-index",
                    ),
                    focused: attribute(
                        '[data-testid="focus-indicator"]',
                        "data-index",
                    ),
                    drops: attribute(
                        '[data-testid="feed-status"]',
                        "data-drops",
                    ),
                };
            });
        const before = await read();
        // the point before the last, a few appends ago
        expect(before.selected).toBe(before.focused);
        expect(before.selected).toBeGreaterThan(990_000);
        // every append drops as many points from the head: every index moves down
        await ticks(page, 3);
        const after = await read();
        const dropped = (after.drops - before.drops) * 100;
        expect(dropped).toBeGreaterThanOrEqual(300);
        expect(after.selected).toBe(before.selected - dropped);
        expect(after.focused).toBe(before.focused - dropped);
        // the new data is said in the app's words, from the library's record
        await expect(page.getByTestId("live-region")).toHaveText(
            /^Feed: [\d,]+ new points, now /,
            { timeout: 12_000 },
        );
    });

    test("the viewport follows the feed while pinned to its end, stays when scrolled back, and never moves under a drag", async ({
        page,
    }) => {
        await page.goto(`${PLAYGROUND}/live-feed`);
        const { x, y, box } = await ready(page.getByTestId("chart"));
        const follow = page.getByTestId("feed-follow");
        await ticks(page, 2);
        // not zoomed: the whole feed, its end included
        await expect(follow).toHaveAttribute("data-following", "");
        await expect(follow).not.toHaveAttribute("data-end");

        // a zoom around the pointer leaves the end; a command brings the domain back to it
        await page.mouse.move(x, y);
        await page.mouse.wheel(0, -600);
        await expect(follow).toHaveAttribute("data-end");
        await expect(follow).not.toHaveAttribute("data-following");
        await page.getByTestId("feed-live").click();
        await expect(follow).toHaveAttribute("data-following", "");
        const pinned = await endOf(page);
        await ticks(page, 3);
        await expect.poll(() => endOf(page)).toBeGreaterThan(pinned);
        // a zoom while following is around the end: still live
        await page.mouse.move(x, y);
        await page.mouse.wheel(0, -300);
        await ticks(page, 3);
        await expect(follow).toHaveAttribute("data-following", "");

        // a pressed pointer holds the picture: no append moves it
        await page.mouse.down();
        const held = await endOf(page);
        await ticks(page, 3);
        expect(await endOf(page)).toBe(held);
        // dragged back, and let go: it stays where it was left
        await page.mouse.move(x + box.width / 4, y, { steps: 5 });
        await page.mouse.up();
        await expect(follow).not.toHaveAttribute("data-following");
        const left = await endOf(page);
        expect(left).toBeLessThan(held);
        await ticks(page, 3);
        expect(await endOf(page)).toBe(left);

        // back to the feed's end by a command
        await page.getByTestId("feed-live").click();
        await expect(follow).toHaveAttribute("data-following", "");
        const live = await endOf(page);
        expect(live).toBeGreaterThan(held);
        await ticks(page, 2);
        await expect.poll(() => endOf(page)).toBeGreaterThan(live);
    });
});
