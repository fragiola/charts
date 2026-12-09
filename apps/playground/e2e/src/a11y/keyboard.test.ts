// Q4 in the built playground: the chart is one tab stop reached by keyboard, the keys walk the
// chart, its series and their points (SVG and canvas alike), every announcement is the app's
// sentence in a polite live region, bursts are throttled, the brush's handles are sliders in a
// known tab order, the data table renders only the rows in view, and axe finds no violation
// with everything open.
import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page, test } from "@playwright/test";
import "../page-globals.ts";
import { PLAYGROUND } from "../../../../../scripts/ports.ts";

async function open(page: Page, scenario: string) {
    await page.goto(`${PLAYGROUND}/${scenario}`);
    const chart = page.getByTestId("chart");
    const plot = chart.locator('[data-charts-part="plot"]');
    await expect(plot).toBeAttached();
    const region = page.getByTestId("live-region");
    return { chart, plot, region };
}

/** The colour modes every page is checked in: light, dark, and a contrast theme. */
const MODES = [
    {
        name: "light",
        media: { colorScheme: "light", forcedColors: "none" },
    },
    {
        name: "dark",
        media: { colorScheme: "dark", forcedColors: "none" },
    },
    {
        name: "forced colours",
        media: { colorScheme: "dark", forcedColors: "active" },
    },
] as const;

const SERIES = (name: string, position: number) =>
    new RegExp(
        `^${name}, series ${position} of 2: 365 points, Jan 1, 2025 to Dec 31, 2025, values [-\\d.,]+ to [-\\d.,]+\\.$`,
    );

/** Drills from the chart to the first point of the first series. */
async function toFirstPoint(page: Page, region: Locator) {
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await expect(region).toHaveText(/Point 1 of [\d,]+\.$/);
}

test.describe("a11y-line: the keyboard on SVG", () => {
    test("Tab reaches the plot, a named group; the keys walk chart, series and points", async ({
        page,
    }) => {
        const { plot, region } = await open(page, "a11y-line");
        await expect(plot).toHaveAttribute("tabindex", "0");
        // Tab from the summary paragraph lands on the plot: it is the chart's first tab stop
        await page.locator("main p").first().click();
        await page.keyboard.press("Tab");
        await expect(plot).toBeFocused();
        await expect(plot).toHaveAttribute("data-focus-visible", "");
        await expect(plot).toHaveAttribute("data-focus-level", "chart");
        const indicator = page.getByTestId("focus-indicator");
        await expect(indicator).toHaveCount(0);

        // the series level: an arrow enters it, the arrows walk the series, each with its summary
        await page.keyboard.press("ArrowRight");
        await expect(region).toHaveText(SERIES("Lisbon", 1));
        await expect(plot).toHaveAttribute("data-focus-level", "series");
        await expect(indicator).toHaveAttribute("data-level", "series");
        await expect(indicator).toHaveAttribute("data-series-id", "day-1");
        expect(await indicator.evaluate((element) => element.tagName)).toBe(
            "rect",
        );
        // the legend shows which series the keyboard is on
        await expect(
            page.locator(
                '[data-charts-part="legend-item"][data-series-id="day-1"]',
            ),
        ).toHaveAttribute("data-focused", "");
        await page.keyboard.press("ArrowRight");
        await expect(region).toHaveText(SERIES("Porto", 2));
        await page.keyboard.press("ArrowLeft");
        await expect(region).toHaveText(SERIES("Lisbon", 1));
        await page.keyboard.press("ArrowDown");
        await expect(region).toHaveText(SERIES("Porto", 2));
        await page.keyboard.press("ArrowUp");
        await expect(region).toHaveText(SERIES("Lisbon", 1));
        await page.keyboard.press("End");
        await expect(region).toHaveText(SERIES("Porto", 2));
        await page.keyboard.press("Home");
        await expect(region).toHaveText(SERIES("Lisbon", 1));

        // the point level: Enter drills in, the arrows walk points and series
        await page.keyboard.press("Enter");
        await expect(region).toHaveText(
            /^Lisbon, Jan 1, 2025: [-\d.,]+\. Point 1 of 365\.$/,
        );
        await expect(plot).toHaveAttribute("data-focus-level", "point");
        await expect(indicator).toHaveAttribute("data-level", "point");
        await expect(indicator).toHaveAttribute("data-index", "0");
        await page.keyboard.press("ArrowRight");
        await expect(indicator).toHaveAttribute("data-index", "1");
        await page.keyboard.press("ArrowDown");
        await expect(indicator).toHaveAttribute("data-series-id", "day-2");
        await expect(region).toHaveText(
            /^Porto, Jan 2, 2025: .* Point 2 of 365\.$/,
        );
        await page.keyboard.press("ArrowUp");
        await expect(region).toHaveText(/^Lisbon, Jan 2, 2025: /);
        await page.keyboard.press("ArrowLeft");
        await expect(region).toHaveText(/Point 1 of 365\.$/);
        await page.keyboard.press("End");
        await expect(region).toHaveText(/Point 365 of 365\.$/);
        await page.keyboard.press("Home");
        await expect(region).toHaveText(/Point 1 of 365\.$/);
        await page.keyboard.press("PageDown");
        await expect(region).toHaveText(/Point 38 of 365\.$/);
        await page.keyboard.press("PageUp");
        await expect(region).toHaveText(/Point 1 of 365\.$/);

        // Escape drills out a level at a time, then there is nothing left to leave
        await page.keyboard.press("Escape");
        await expect(region).toHaveText(SERIES("Lisbon", 1));
        await expect(indicator).toHaveAttribute("data-level", "series");
        await page.keyboard.press("Escape");
        await expect(region).toHaveText("Back on the chart.");
        await expect(indicator).toHaveCount(0);
        await expect(plot).toHaveAttribute("data-focus-level", "chart");
        await expect(plot).toBeFocused();
    });

    test("Home and End stay in a zoomed view, Ctrl+Home and Ctrl+End leave it, and the view follows", async ({
        page,
    }) => {
        const { plot, region } = await open(page, "a11y-line");
        await plot.focus();
        await toFirstPoint(page, region);
        for (let i = 0; i < 6; i++) await page.keyboard.press("PageDown");
        await page.keyboard.press("+");
        await page.keyboard.press("+");
        await expect(plot).toHaveAttribute("data-zoomed", "");
        const indicator = page.getByTestId("focus-indicator");
        // the region is throttled: the model's focus is read on the indicator
        const move = async (key: string): Promise<number> => {
            const before = await indicator.getAttribute("data-index");
            await page.keyboard.press(key);
            await expect(indicator).not.toHaveAttribute(
                "data-index",
                before ?? "",
            );
            return Number(await indicator.getAttribute("data-index")) + 1;
        };
        const last = await move("End");
        expect(last).toBeLessThan(365);
        const first = await move("Home");
        expect(first).toBeGreaterThan(1);
        expect(first).toBeLessThan(last);
        await page.keyboard.press("Control+End");
        await expect(region).toHaveText(/Point 365 of 365\.$/);
        // the point was outside the view: the view came to it
        await expect(page.getByTestId("focus-indicator")).toHaveAttribute(
            "data-index",
            "364",
        );
        await page.keyboard.press("Control+Home");
        await expect(region).toHaveText(/Point 1 of 365\.$/);
        await expect(page.getByTestId("focus-indicator")).toHaveAttribute(
            "data-index",
            "0",
        );
        await expect(plot).toHaveAttribute("data-zoomed", "");
    });

    test("Enter selects, Space adds, + zooms around the focus, Shift and an arrow pans; all announced in the app's words", async ({
        page,
    }) => {
        const { chart, plot, region } = await open(page, "a11y-line");
        await plot.focus();
        await toFirstPoint(page, region);
        await page.keyboard.press("PageDown");
        await page.keyboard.press("Enter");
        await expect(region).toHaveText(/^Selected Lisbon, .*\. 1 selected\.$/);
        await expect(
            chart.locator(
                '[data-charts-part="selected-points"] [data-charts-part="point"]',
            ),
        ).toHaveCount(1);
        await page.keyboard.press("Space");
        await page.keyboard.press("ArrowRight");
        await page.keyboard.press("Space");
        await expect(region).toHaveText(/2 selected\.$/);
        // a modifier with Enter or Space is not the chart's: nothing changes
        await page.keyboard.press("ArrowRight");
        await page.keyboard.press("Shift+Enter");
        await page.keyboard.press("Shift+Space");
        await expect(
            chart.locator(
                '[data-charts-part="selected-points"] [data-charts-part="point"]',
            ),
        ).toHaveCount(2);

        await page.keyboard.press("+");
        await expect(region).toHaveText(/^Showing .* to .*\.$/);
        await expect(plot).toHaveAttribute("data-zoomed", "");
        const zoomed = await region.textContent();
        await page.keyboard.press("Shift+ArrowRight");
        await expect(region).not.toHaveText(zoomed ?? "");
        await expect(region).toHaveText(/^Showing .* to .*\.$/);
        await page.keyboard.press("Shift+ArrowLeft");
        await expect(region).toHaveText(zoomed ?? "");
        await page.keyboard.press("-");
        await page.keyboard.press("-");
        await page.keyboard.press("-");
        await page.keyboard.press("-");
        await expect(region).toHaveText("Showing everything.");
        await expect(plot).not.toHaveAttribute("data-zoomed", "");

        await page.keyboard.press("Escape");
        await page.keyboard.press("Escape");
        await expect(region).toHaveText("Back on the chart.");
        await expect(page.getByTestId("focus-indicator")).toHaveCount(0);
    });

    test("the help key says the keymap, the same entries the help lists", async ({
        page,
    }) => {
        const { plot, region } = await open(page, "a11y-line");
        await plot.focus();
        await page.keyboard.press("?");
        await expect(region).toHaveText(/→: Next series, or next point\./);
        await expect(region).toHaveText(
            /Esc: Clear the brush, then go back up a level\./,
        );
        const help = page.getByTestId("keymap-help");
        await help.locator("summary").click();
        const rows = await help.locator("dd").allTextContents();
        const said = (await region.textContent()) ?? "";
        expect(rows.length).toBe(18);
        for (const row of rows) expect(said).toContain(`: ${row}.`);
        // Ctrl is part of a key's name
        await expect(
            help.locator("dt").filter({ hasText: "Ctrl+Home" }),
        ).toHaveCount(1);
    });

    test("the whole navigation runs as commands, with no key event", async ({
        page,
    }) => {
        const { plot, region } = await open(page, "a11y-line");
        await plot.focus();
        // a key after a click is what shows the indicator; here the focus is the keyboard's
        const run = (json: string) =>
            page.evaluate(
                (envelope) =>
                    window.__chartsChart?.model?.dispatch(JSON.parse(envelope)),
                json,
            );
        expect(await run('{"command":"focus.in"}')).toMatchObject({
            ok: true,
            value: { level: "series", seriesId: "day-1" },
        });
        await expect(region).toHaveText(SERIES("Lisbon", 1));
        await run('{"command":"focus.next"}');
        await expect(region).toHaveText(SERIES("Porto", 2));
        await run('{"command":"focus.in"}');
        await expect(region).toHaveText(
            /^Porto, Jan 1, 2025: .* Point 1 of 365\.$/,
        );
        await run('{"command":"focus.page","payload":{"to":"next"}}');
        await expect(region).toHaveText(/Point 38 of 365\.$/);
        await run('{"command":"focus.across","payload":{"to":"previous"}}');
        await expect(region).toHaveText(/^Lisbon, .* Point 38 of 365\.$/);
        await run('{"command":"focus.last","payload":{"scope":"all"}}');
        await expect(region).toHaveText(/Point 365 of 365\.$/);
        expect(await run('{"command":"focus.next"}')).toMatchObject({
            ok: false,
            error: { code: "refused" },
        });
        await run('{"command":"focus.out"}');
        await expect(region).toHaveText(SERIES("Lisbon", 1));
        await run('{"command":"focus.out"}');
        await expect(region).toHaveText("Back on the chart.");
        await expect(plot).toHaveAttribute("data-focus-level", "chart");
    });

    test("Tab order: the plot, the brush's handles (sliders), the legend; Tab always leaves", async ({
        page,
    }) => {
        const { chart, plot, region } = await open(page, "a11y-line");
        await page.evaluate(() =>
            window.__chartsChart?.model?.dispatch({
                command: "brush.set",
                payload: {
                    ranges: [
                        {
                            axisId: "time",
                            range: [Date.UTC(2025, 2, 1), Date.UTC(2025, 4, 1)],
                        },
                    ],
                },
            }),
        );
        const handles = chart.locator('[data-charts-part="brush-handle"]');
        await expect(handles).toHaveCount(2);
        await plot.focus();
        await toFirstPoint(page, region);
        // Tab is never a move inside the chart: it goes on to the next tab stop
        await page.keyboard.press("Tab");
        const start = page.getByRole("slider", {
            name: "Brushed range, first day",
        });
        const end = page.getByRole("slider", {
            name: "Brushed range, last day",
        });
        await expect(start).toBeFocused();
        await expect(start).toHaveAttribute("aria-valuetext", "Mar 1, 2025");
        await expect(start).toHaveAttribute("aria-orientation", "horizontal");
        // the slider's ends are the axis' whole extent
        await expect(start).toHaveAttribute(
            "aria-valuemin",
            String(Date.UTC(2025, 0, 1)),
        );
        await expect(start).toHaveAttribute(
            "aria-valuemax",
            String(Date.UTC(2025, 11, 31)),
        );
        // its arrows move the handle, not the chart's focus
        await page.keyboard.press("ArrowRight");
        await expect(start).not.toHaveAttribute(
            "aria-valuetext",
            "Mar 1, 2025",
        );
        await expect(page.getByTestId("focus-indicator")).toHaveCount(0);
        await page.keyboard.press("Tab");
        await expect(end).toBeFocused();
        await expect(end).toHaveAttribute("aria-valuetext", "May 1, 2025");
        await page.keyboard.press("Tab");
        await expect(
            page.getByRole("group", { name: "Series" }).getByRole("button", {
                name: "Lisbon",
            }),
        ).toBeFocused();
        await page.keyboard.press("Tab");
        await expect(page.getByRole("button", { name: "Porto" })).toBeFocused();
        // and back: the plot still has its focused point
        await page.keyboard.press("Shift+Tab");
        await page.keyboard.press("Shift+Tab");
        await page.keyboard.press("Shift+Tab");
        await page.keyboard.press("Shift+Tab");
        await expect(plot).toBeFocused();
        await expect(page.getByTestId("focus-indicator")).toHaveAttribute(
            "data-index",
            "0",
        );
        // zoomed away from the brush, a handle's value is still inside its slider's ends
        await page.evaluate(() =>
            window.__chartsChart?.model?.dispatch({
                command: "viewport.zoom",
                payload: {
                    axisId: "time",
                    domain: [Date.UTC(2025, 8, 1), Date.UTC(2025, 9, 1)],
                },
            }),
        );
        for (const handle of await handles.all()) {
            const [min, now, max] = await Promise.all(
                ["aria-valuemin", "aria-valuenow", "aria-valuemax"].map(
                    async (name) => Number(await handle.getAttribute(name)),
                ),
            );
            expect(now).toBeGreaterThanOrEqual(min as number);
            expect(now).toBeLessThanOrEqual(max as number);
        }
    });

    test("a held key is throttled: the first and the last are said, not every step", async ({
        page,
    }) => {
        const { plot, region } = await open(page, "a11y-line");
        await plot.focus();
        await toFirstPoint(page, region);
        // the throttle's window after the last sentence has passed
        await page.waitForTimeout(400);
        await region.evaluate((element) => {
            const texts: string[] = [];
            (window as unknown as { __texts: string[] }).__texts = texts;
            new MutationObserver(() =>
                texts.push(element.textContent ?? ""),
            ).observe(element, {
                childList: true,
                characterData: true,
                subtree: true,
            });
        });
        for (let i = 0; i < 20; i++) {
            await page.keyboard.press("ArrowRight", { delay: 0 });
        }
        await expect(region).toHaveText(/Point 21 of 365\.$/);
        const texts = await page.evaluate(
            () => (window as unknown as { __texts: string[] }).__texts,
        );
        expect(texts[0]).toMatch(/Point 2 of 365\.$/);
        expect(texts.at(-1)).toMatch(/Point 21 of 365\.$/);
        expect(texts.length).toBeLessThan(20);
    });

    test("a repeated sentence is said again", async ({ page }) => {
        const { plot, region } = await open(page, "a11y-line");
        await plot.focus();
        await page.keyboard.press("?");
        await expect(region).toHaveText(/Say these keys\./);
        const first = await region.evaluate((element) => element.textContent);
        expect(first).not.toMatch(/\u00a0$/);
        // past the throttle's window, the same sentence again: a new string for the screen reader
        await page.waitForTimeout(400);
        await page.keyboard.press("?");
        await expect
            .poll(() => region.evaluate((element) => element.textContent))
            .toBe(`${first}\u00a0`);
    });

    test("the data table: both series joined on the day, the rows in view only, the real row count", async ({
        page,
    }) => {
        await open(page, "a11y-line");
        await page.getByTestId("toggle-table").click();
        // the caption names the table and the scrolling region around it
        const table = page.getByRole("region", {
            name: "Lisbon, Porto: value by day, every point",
        });
        await expect(table).toHaveAttribute("data-charts-part", "data-table");
        await expect(
            page.getByRole("table", {
                name: "Lisbon, Porto: value by day, every point",
            }),
        ).toHaveAttribute("aria-rowcount", "366");
        for (const name of ["Day", "Lisbon", "Porto"]) {
            await expect(
                table.getByRole("columnheader", { name }),
            ).toBeVisible();
        }
        const rows = table.locator('[data-charts-part="data-table-row"]');
        expect(await rows.count()).toBeLessThan(40);
        await expect(rows.first()).toHaveAttribute("aria-rowindex", "2");
        // a row is one day: its header, then a value per series
        await expect(rows.first().getByRole("rowheader")).toHaveText(
            "Jan 1, 2025",
        );
        await expect(rows.first().getByRole("cell")).toHaveCount(2);
        // the rows start under the caption and the header: the row at the view's top is
        // the one that far above row 200, and 8 more are rendered before it
        const above = await table.evaluate((element) => {
            const spacer = element.querySelector(
                '[data-charts-part="data-table-spacer"]',
            );
            const top =
                (spacer?.getBoundingClientRect().top ?? 0) -
                element.getBoundingClientRect().top -
                element.clientTop;
            element.scrollTop = 200 * 24;
            return Math.ceil(top / 24);
        });
        const first = 200 - above - 8;
        await expect(rows.first()).toHaveAttribute("data-row", String(first));
        await expect(rows.first()).toHaveAttribute(
            "aria-rowindex",
            String(first + 2),
        );
        await expect(rows.first().getByRole("rowheader")).toHaveText(/2025$/);
    });

    test("the data table sorts by a column: aria-sort on its header, the rows in that order, by keyboard", async ({
        page,
    }) => {
        await open(page, "a11y-line");
        await page.getByTestId("toggle-table").click();
        const table = page.getByTestId("data-table");
        const header = (name: string) =>
            table.getByRole("columnheader", { name });
        await expect(header("Day")).toHaveAttribute("aria-sort", "ascending");
        await expect(header("Lisbon")).not.toHaveAttribute("aria-sort");
        const rows = table.locator('[data-charts-part="data-table-row"]');
        const values = async (column: number) => {
            const texts = await rows
                .locator(`td:nth-of-type(${column})`)
                .allTextContents();
            return texts.map((text) => Number(text.replaceAll(",", "")));
        };
        // the sort button is a tab stop named by the app; Enter sorts ascending
        const sortLisbon = header("Lisbon").getByRole("button", {
            name: "Lisbon",
        });
        await sortLisbon.focus();
        await page.keyboard.press("Enter");
        await expect(header("Lisbon")).toHaveAttribute(
            "aria-sort",
            "ascending",
        );
        await expect(header("Day")).not.toHaveAttribute("aria-sort");
        const ascending = await values(1);
        expect(ascending.length).toBeGreaterThan(5);
        expect(ascending).toEqual([...ascending].sort((a, b) => a - b));
        // the same count and the same places: a sort moves rows, it does not renumber them
        await expect(table.locator("table")).toHaveAttribute(
            "aria-rowcount",
            "366",
        );
        await expect(rows.first()).toHaveAttribute("aria-rowindex", "2");
        // again: descending
        await page.keyboard.press("Enter");
        await expect(header("Lisbon")).toHaveAttribute(
            "aria-sort",
            "descending",
        );
        const descending = await values(1);
        expect(descending).toEqual([...descending].sort((a, b) => b - a));
        expect(descending[0]).toBeGreaterThan(ascending[0] as number);
        // back by day
        await header("Day").getByRole("button").click();
        await expect(header("Day")).toHaveAttribute("aria-sort", "ascending");
        await expect(rows.first().getByRole("rowheader")).toHaveText(
            "Jan 1, 2025",
        );
    });

    for (const mode of MODES) {
        test(`no axe violation at any level, with the handles, the keymap help and the table open (${mode.name})`, async ({
            page,
        }) => {
            await page.emulateMedia(mode.media);
            const { plot } = await open(page, "a11y-line");
            await page.evaluate(() =>
                window.__chartsChart?.model?.dispatch({
                    command: "brush.set",
                    payload: {
                        ranges: [
                            {
                                axisId: "time",
                                range: [
                                    Date.UTC(2025, 2, 1),
                                    Date.UTC(2025, 4, 1),
                                ],
                            },
                        ],
                    },
                }),
            );
            await plot.focus();
            await page.getByTestId("keymap-help").locator("summary").click();
            await page.getByTestId("toggle-table").click();
            await expect(
                page.getByTestId("data-table").getByRole("rowheader").first(),
            ).toBeVisible();
            // sorted by a series: the header's aria-sort and the arrow are in the page
            await page
                .getByTestId("data-table")
                .getByRole("button", { name: "Porto" })
                .click();
            await plot.focus();
            for (const key of ["ArrowRight", "Enter", "ArrowRight"]) {
                await page.keyboard.press(key);
                const results = await new AxeBuilder({ page }).analyze();
                expect(results.violations, key).toEqual([]);
            }
        });
    }

    test("the accessibility tree: a named group with its sliders, a status, the legend", async ({
        page,
    }) => {
        const { chart, plot } = await open(page, "a11y-line");
        await page.evaluate(() =>
            window.__chartsChart?.model?.dispatch({
                command: "brush.set",
                payload: {
                    ranges: [
                        {
                            axisId: "time",
                            range: [Date.UTC(2025, 2, 1), Date.UTC(2025, 4, 1)],
                        },
                    ],
                },
            }),
        );
        await plot.focus();
        await page.keyboard.press("ArrowRight");
        // no element per series or point: the tree is the same at every level
        await expect(chart).toMatchAriaSnapshot(`
            - group "Daily values, Lisbon and Porto, 2025":
              - slider "Brushed range, first day"
              - slider "Brushed range, last day"
            - status: /^Lisbon, series 1 of 2/
            - group "Series":
              - button "Lisbon" [pressed]
              - button "Porto" [pressed]
        `);
        await page.keyboard.press("Enter");
        await expect(chart).toMatchAriaSnapshot(`
            - group "Daily values, Lisbon and Porto, 2025":
              - slider "Brushed range, first day"
              - slider "Brushed range, last day"
            - status: /^Lisbon, Jan 1, 2025/
            - group "Series":
              - button "Lisbon" [pressed]
              - button "Porto" [pressed]
        `);
    });
});

test.describe("a11y-scatter: the keyboard on canvas", () => {
    test("the keys walk the clusters, then an unsorted cluster in x order, over the canvas", async ({
        page,
    }) => {
        const { chart, plot, region } = await open(page, "a11y-scatter");
        await expect(
            chart.locator('[data-charts-part="canvas"]'),
        ).toBeAttached();
        await plot.focus();
        const indicator = page.getByTestId("focus-indicator");
        // the series level, drawn over the canvas as the cluster's box
        await page.keyboard.press("ArrowRight");
        await expect(region).toHaveText(
            /^North cluster, series 1 of 6: [\d,]+ points, [-\d.,]+ to [-\d.,]+, values [-\d.,]+ to [-\d.,]+\.$/,
        );
        await expect(indicator).toHaveAttribute("data-level", "series");
        const box = await indicator.boundingBox();
        const frame = await plot.boundingBox();
        expect(box?.width).toBeGreaterThan(10);
        // a cluster's box is its own, not the plot's
        expect(box?.width).toBeLessThan((frame?.width ?? 0) * 0.9);
        await page.keyboard.press("ArrowRight");
        await expect(region).toHaveText(/^East cluster, series 2 of 6: /);
        await page.keyboard.press("End");
        await expect(region).toHaveText(/, series 6 of 6: /);
        await page.keyboard.press("Home");
        await expect(region).toHaveText(/^North cluster, series 1 of 6: /);
        // the point level
        await page.keyboard.press("Enter");
        const xs: number[] = [];
        for (let i = 0; i < 4; i++) {
            if (i > 0) await page.keyboard.press("ArrowRight");
            await expect(region).toHaveText(
                new RegExp(`Point ${i + 1} of [\\d,]+\\.$`),
            );
            const text = (await region.textContent()) ?? "";
            const x = /, ([-\d.,]+): /.exec(text)?.[1] ?? "";
            xs.push(Number(x.replaceAll(",", "")));
        }
        expect(xs).toEqual([...xs].sort((a, b) => a - b));
        await expect(region).toHaveText(/^North cluster, /);
        await expect(indicator).toHaveAttribute("data-level", "point");
        await page.keyboard.press("ArrowLeft");
        await expect(region).toHaveText(/Point 3 of [\d,]+\.$/);
        await page.keyboard.press("PageDown");
        await expect(region).not.toHaveText(/Point 3 of [\d,]+\.$/);
        await page.keyboard.press("Control+End");
        // the last of the whole series: its position is the count
        await expect(region).toHaveText(/Point ([\d,]+) of \1\.$/);
        await page.keyboard.press("Control+Home");
        await expect(region).toHaveText(/Point 1 of [\d,]+\.$/);
        await page.keyboard.press("ArrowDown");
        await expect(region).toHaveText(/^East cluster, /);
        await page.keyboard.press("ArrowUp");
        await expect(region).toHaveText(/^North cluster, /);
        await page.keyboard.press("Enter");
        await expect(
            chart.locator(
                '[data-charts-part="selected-points"] [data-charts-part="point"]',
            ),
        ).toHaveCount(1);
        await page.keyboard.press("ArrowRight");
        await page.keyboard.press("Space");
        await expect(region).toHaveText(/2 selected\.$/);
        await page.keyboard.press("+");
        await expect(region).toHaveText(/^Showing .* to .*\.$/);
        await page.keyboard.press("-");
        await page.keyboard.press("-");
        await page.keyboard.press("?");
        await expect(region).toHaveText(/Say these keys\./);
        await page.keyboard.press("Escape");
        await expect(region).toHaveText(/^North cluster, series 1 of 6: /);
        await page.keyboard.press("Escape");
        await expect(region).toHaveText("Back on the chart.");
        await expect(indicator).toHaveCount(0);
    });

    test("the accessibility tree: the canvas is hidden, the named group and the status remain", async ({
        page,
    }) => {
        const { chart, plot } = await open(page, "a11y-scatter");
        await plot.focus();
        await page.keyboard.press("ArrowRight");
        await expect(chart).toMatchAriaSnapshot(`
            - group "Six clusters of points"
            - status: /^North cluster, series 1 of 6/
        `);
        await page.keyboard.press("Enter");
        await expect(chart).toMatchAriaSnapshot(`
            - group "Six clusters of points"
            - status: /^North cluster, /
        `);
    });

    for (const mode of MODES) {
        test(`a 50 k-row data table renders a few dozen rows; no axe violation at the series and point levels (${mode.name})`, async ({
            page,
        }) => {
            await page.emulateMedia(mode.media);
            const { plot } = await open(page, "a11y-scatter");
            await page.getByTestId("toggle-table").click();
            const table = page.getByTestId("data-table");
            // the table reads the store the canvas draws from: one cluster, every point
            await expect(table).toHaveAccessibleName(
                "North cluster: y by x, every point",
            );
            const count = Number(
                await table.locator("table").getAttribute("aria-rowcount"),
            );
            expect(count).toBeGreaterThan(10_000);
            expect(
                await table
                    .locator('[data-charts-part="data-table-row"]')
                    .count(),
            ).toBeLessThan(40);
            // an unsorted series is joined in x order
            const xs = (
                await table.getByRole("rowheader").allTextContents()
            ).map((text) => Number(text.replaceAll(",", "")));
            expect(xs).toEqual([...xs].sort((a, b) => a - b));
            await plot.focus();
            for (const key of ["ArrowRight", "Enter"]) {
                await page.keyboard.press(key);
                const results = await new AxeBuilder({ page }).analyze();
                expect(results.violations, key).toEqual([]);
            }
        });
    }
});

test("line-1m: the keyboard on 3 × 1 M points, and a million-row table", async ({
    page,
}) => {
    await page.goto(`${PLAYGROUND}/line-1m`);
    const chart = page.getByTestId("chart");
    const plot = chart.locator('[data-charts-part="plot"]');
    await expect(
        chart.locator('[data-charts-part="line"]').first(),
    ).toHaveAttribute("d", /^M/);
    await plot.focus();
    await page.keyboard.press("ArrowRight");
    await expect(chart.locator('[data-charts-part="live-region"]')).toHaveText(
        /^Alpha, series 1 of 3: 1,000,000 points, /,
    );
    await page.keyboard.press("Enter");
    await expect(chart.locator('[data-charts-part="live-region"]')).toHaveText(
        /^Alpha, .*Point 1 of 1,000,000\.$/,
    );
    await page.keyboard.press("End");
    await expect(chart.locator('[data-charts-part="live-region"]')).toHaveText(
        /Point 1,000,000 of 1,000,000\.$/,
    );
    await page.getByTestId("toggle-table").click();
    const table = page.getByTestId("data-table");
    await expect(table.locator("table")).toHaveAttribute(
        "aria-rowcount",
        "1000001",
    );
    // the three series share their instants: one row each, three values a row
    const rows = table.locator('[data-charts-part="data-table-row"]');
    expect(await rows.count()).toBeLessThan(40);
    await expect(rows.first().getByRole("cell")).toHaveCount(3);
    for (const name of ["Time", "Alpha"]) {
        await expect(table.getByRole("columnheader", { name })).toBeVisible();
    }
    // a million rows of 24 px are taller than a browser lets an element be: the scroll range
    // is capped, and still ends on the last row, with its real index
    expect(
        await table.evaluate((element) => element.scrollHeight),
    ).toBeLessThan(16_000_000);
    await table.evaluate((element) => {
        element.scrollTop = element.scrollHeight;
    });
    await expect(rows.last()).toHaveAttribute("aria-rowindex", "1000001");
    await expect(rows.last()).toHaveAttribute("data-row", "999999");
    await table.evaluate((element) => {
        element.scrollTop = (element.scrollHeight - element.clientHeight) / 2;
    });
    const firstRow = async () =>
        Number(await rows.first().getAttribute("data-row"));
    await expect.poll(firstRow).toBeLessThan(501_000);
    const middle = await firstRow();
    expect(middle).toBeGreaterThan(499_000);
    await expect(rows.first()).toHaveAttribute(
        "aria-rowindex",
        String(middle + 2),
    );
    // sorted by a series, a million rows: the smallest value first
    await table.evaluate((element) => {
        element.scrollTop = 0;
    });
    await expect.poll(firstRow).toBe(0);
    await table.getByRole("button", { name: "Alpha" }).click();
    await expect(
        table.getByRole("columnheader", { name: "Alpha" }),
    ).toHaveAttribute("aria-sort", "ascending");
    const sorted = (
        await rows.locator("td:nth-of-type(1)").allTextContents()
    ).map((text) => Number(text.replaceAll(",", "")));
    expect(sorted.length).toBeGreaterThan(5);
    expect(sorted).toEqual([...sorted].sort((a, b) => a - b));
    await expect(rows.first()).toHaveAttribute("aria-rowindex", "2");
});
