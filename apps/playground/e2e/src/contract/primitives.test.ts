// The primitive contract (AGENTS.md rule 4) on the built playground: every element the adapter
// renders carries `data-charts-part`, writes no text and no accessible name, and its inline style
// holds only structural properties. The Q6 scenarios add no cosmetic inline style of their own.
import { expect, type Locator, test } from "@playwright/test";
import "../page-globals.ts";
import { PLAYGROUND } from "../../../../../scripts/ports.ts";

/** The inline style properties the adapter and the core may write. */
const STRUCTURAL = [
    "position",
    "inset",
    "top",
    "right",
    "bottom",
    "left",
    "width",
    "height",
    "overflow",
    "overflow-x",
    "overflow-y",
    "touch-action",
    "transform",
    "pointer-events",
];

/**
 * The attributes a bare part may carry besides `data-*` and `aria-*`: its geometry, what makes
 * it reachable, and the presentation attributes that are structure, not look (any CSS overrides
 * a presentation attribute): a line is never filled, a layer that only shows takes no pointer,
 * a tick label is anchored on its tick.
 */
const ATTRIBUTES = [
    "style",
    "role",
    "tabindex",
    "type",
    "dir",
    "hidden",
    // a table header's scope: semantics
    "scope",
    // geometry
    "d",
    "x",
    "y",
    "x1",
    "y1",
    "x2",
    "y2",
    "cx",
    "cy",
    "r",
    "width",
    "height",
    "dx",
    "dy",
    "transform",
    "viewBox",
    "xmlns",
    "points",
    // presentation attributes that are structure
    "fill",
    "pointer-events",
    "text-anchor",
    "dominant-baseline",
    "overflow",
    "focusable",
    // the plot's clip: its id and the layers that use it
    "id",
    "clip-path",
];

/** The presentation attributes allowed on one part alone. */
const ONLY_ON: Record<string, readonly string[]> = {
    fill: ["line"],
    id: ["plot-clip"],
    "text-anchor": ["axis-tick-label"],
    "dominant-baseline": ["axis-tick-label"],
};

/** Every attribute under `root` the contract does not allow, as `part: name`. */
function foreignAttributes(root: Locator) {
    return root.evaluate(
        (element, [allowed, onlyOn]) => {
            const found = new Set<string>();
            for (const node of [element, ...element.querySelectorAll("*")]) {
                const part = node.getAttribute("data-charts-part") ?? "?";
                for (const name of node.getAttributeNames()) {
                    // the root's class is the app's (its size, here)
                    if (node === element && name === "class") continue;
                    if (name.startsWith("data-") || name.startsWith("aria-"))
                        continue;
                    const parts = onlyOn[name];
                    if (
                        !allowed.includes(name) ||
                        (parts && !parts.includes(part))
                    )
                        found.add(`${part}: ${name}`);
                }
            }
            return [...found].sort();
        },
        [ATTRIBUTES, ONLY_ON] as const,
    );
}

/** Every inline style property written under `root`. */
function inlineStyles(root: Locator) {
    return root.evaluate((element) =>
        [element, ...element.querySelectorAll("*")].flatMap((node) => {
            const style = (node as HTMLElement).style;
            return style ? [...style].map((name) => name) : [];
        }),
    );
}

/** The parts that hold a series' id, and the parts that hold a value (decision 177). */
const ID_PARTS = ["data-table-sort", "legend-label", "tooltip-label"];
const VALUE_PARTS = [
    "axis-tick-label",
    "data-table-cell",
    "data-table-row-header",
    "tooltip-title",
    "tooltip-value",
];
/** The categories of the contract page's rows: the app's own strings. */
const CATEGORIES = ["Jan", "Feb", "Mar", "Apr"];
/** The field the contract page's rows chart gives its series as `x`: the app's own string. */
const X_FIELD = "month";

/**
 * Every text under `root` the default structure may not write, as `part: text`. Allowed, and
 * nothing else: in an id part, the id of the series the element belongs to (`data-series-id`
 * on it or around it); in the sort button of a table's x column (the one header with no
 * series), exactly `xField`, the x field the app's series name (a chart from rows); in a value
 * part, a category of the rows or a number exactly as `Intl` writes it in the format's locale
 * (en-US). The generated axis id (`"x"`) is the library's string: it is not allowed there.
 */
function foreignTexts(root: Locator, xField: string) {
    return root.evaluate(
        (element, [idParts, valueParts, categories, field]) => {
            const number = new Intl.NumberFormat("en-US", {
                maximumFractionDigits: 20,
            });
            const found: string[] = [];
            for (const node of [element, ...element.querySelectorAll("*")]) {
                const part = node.getAttribute("data-charts-part") ?? "?";
                for (const child of node.childNodes) {
                    const text = child.textContent ?? "";
                    if (child.nodeType !== 3 || text === "") continue;
                    // an id part belongs to a series; a table's x column to no series
                    const id =
                        node
                            .closest("[data-series-id]")
                            ?.getAttribute("data-series-id") ??
                        (part === "data-table-sort" &&
                        node.closest('[data-charts-part="data-table-header"]')
                            ? field
                            : undefined);
                    const allowed = idParts.includes(part)
                        ? text === id
                        : valueParts.includes(part) &&
                          (categories.includes(text) ||
                              number.format(
                                  Number(text.replaceAll(",", "")),
                              ) === text);
                    if (!allowed) found.push(`${part}: ${text}`);
                }
            }
            return found;
        },
        [ID_PARTS, VALUE_PARTS, CATEGORIES, xField] as const,
    );
}

/** The parts under `root` that write a text of their own, sorted. */
function writingParts(root: Locator) {
    return root.evaluate((element) => {
        const parts = new Set<string>();
        for (const node of element.querySelectorAll("*")) {
            const writes = [...node.childNodes].some(
                (child) => child.nodeType === 3 && child.textContent !== "",
            );
            if (writes) parts.add(node.getAttribute("data-charts-part") ?? "?");
        }
        return [...parts].sort();
    });
}

test.describe("the primitive contract", () => {
    test("bare parts: data-charts-part everywhere, no text, no name, structural style only", async ({
        page,
    }) => {
        await page.goto(`${PLAYGROUND}/contract-bare`);
        const root = page
            .getByTestId("contract")
            .locator('[data-charts-part="root"]');
        await expect(root.locator('[data-charts-part="line"]')).toHaveAttribute(
            "d",
            /^M/,
        );
        const box = await root
            .locator('[data-charts-part="plot"]')
            .boundingBox();
        if (!box) throw new Error("no plot box");
        // a shift-drag, so the brush renders too
        await page.keyboard.down("Shift");
        await page.mouse.move(box.x + box.width * 0.3, box.y + box.height / 2);
        await page.mouse.down();
        await page.mouse.move(box.x + box.width * 0.4, box.y + box.height / 2, {
            steps: 5,
        });
        await page.mouse.up();
        await page.keyboard.up("Shift");
        await expect(root.locator('[data-charts-part="brush"]')).toBeAttached();
        await expect(
            root.locator('[data-charts-part="brush-handle"]'),
        ).toHaveCount(2);
        // the default ticks: a mark each, no label without a formatter
        await expect(
            root.locator(
                '[data-axis-id="time"] [data-charts-part="axis-tick-mark"]',
            ),
        ).not.toHaveCount(0);
        await expect(root.locator('[data-charts-part="line"]')).toHaveAttribute(
            "fill",
            "none",
        );
        // hover, so the crosshair and the tooltip render too
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await expect(
            root.locator('[data-charts-part="crosshair-marker"]'),
        ).toBeAttached();
        await expect(
            root.locator('[data-charts-part="crosshair-line"]'),
        ).toHaveCount(2);
        await expect(
            root.locator('[data-charts-part="tooltip"]'),
        ).toBeAttached();
        // it has data: no empty state
        await expect(root.locator('[data-charts-part="empty"]')).toHaveCount(0);

        const unmarked = await root.evaluate((element) =>
            [element, ...element.querySelectorAll("*")]
                .filter((node) => !node.hasAttribute("data-charts-part"))
                .map((node) => node.outerHTML.slice(0, 80)),
        );
        expect(unmarked).toEqual([]);
        expect(await root.textContent()).toBe("");
        await expect(
            root.locator(
                "[aria-label], [aria-labelledby], [title], title, desc",
            ),
        ).toHaveCount(0);
        await expect(root.locator("[class]")).toHaveCount(0);
        const styles = await inlineStyles(root);
        expect(styles.filter((name) => !STRUCTURAL.includes(name))).toEqual([]);
        expect(await foreignAttributes(root)).toEqual([]);
    });

    test("bars, points, a layer, the canvas and the selected points keep the same contract", async ({
        page,
    }) => {
        await page.goto(`${PLAYGROUND}/contract-bare`);
        const root = page
            .getByTestId("contract-small")
            .locator('[data-charts-part="root"]');
        await expect(root.locator('[data-charts-part="bar"]')).toHaveCount(12);
        const point = root.locator('[data-charts-part="point"]').nth(4);
        await expect(point).toBeAttached();
        const box = await point.boundingBox();
        if (!box) throw new Error("no point box");
        // select the point: the selected-points layer renders its mark
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
        await expect(
            root.locator(
                '[data-charts-part="selected-points"] [data-charts-part="point"]',
            ),
        ).toHaveCount(1);
        await expect(
            root.locator('[data-charts-part="canvas"]'),
        ).toBeAttached();
        await expect(
            root.locator(
                '[data-charts-part="layer"] [data-charts-part="gridline"]',
            ),
        ).not.toHaveCount(0);

        const unmarked = await root.evaluate((element) =>
            [element, ...element.querySelectorAll("*")]
                .filter((node) => !node.hasAttribute("data-charts-part"))
                .map((node) => node.outerHTML.slice(0, 80)),
        );
        expect(unmarked).toEqual([]);
        expect(await root.textContent()).toBe("");
        await expect(
            root.locator(
                "[aria-label], [aria-labelledby], [title], title, desc",
            ),
        ).toHaveCount(0);
        await expect(root.locator("[class]")).toHaveCount(0);
        const styles = await inlineStyles(root);
        expect(styles.filter((name) => !STRUCTURAL.includes(name))).toEqual([]);
        expect(await foreignAttributes(root)).toEqual([]);
    });

    test("the keyboard parts: a focus indicator, a live region and a data table with no text of their own", async ({
        page,
    }) => {
        await page.goto(`${PLAYGROUND}/contract-bare`);
        const root = page
            .getByTestId("contract-small")
            .locator('[data-charts-part="root"]');
        const plot = root.locator('[data-charts-part="plot"]');
        await plot.focus();
        // onto a series: the indicator is its box
        await page.keyboard.press("ArrowRight");
        await expect(
            root.locator('[data-charts-part="focus-indicator"]'),
        ).toHaveAttribute("data-level", "series");
        await expect(plot).toHaveAttribute("data-focus-level", "series");
        // into its points, across to the other series, select, zoom, ask for the keys
        await page.keyboard.press("Enter");
        await page.keyboard.press("ArrowRight");
        await page.keyboard.press("ArrowDown");
        await page.keyboard.press("Enter");
        await page.keyboard.press("+");
        await page.keyboard.press("?");
        await expect(
            root.locator('[data-charts-part="focus-indicator"]'),
        ).toHaveAttribute("data-level", "point");
        const region = root.locator('[data-charts-part="live-region"]');
        await expect(region).toHaveAttribute("aria-live", "polite");
        // every announcement went through the app's formatter, which says nothing here
        await expect(region).toHaveText("");
        await expect(
            root.locator('[data-charts-part="data-table-row"]'),
        ).toHaveCount(12);

        const unmarked = await root.evaluate((element) =>
            [element, ...element.querySelectorAll("*")]
                .filter((node) => !node.hasAttribute("data-charts-part"))
                .map((node) => node.outerHTML.slice(0, 80)),
        );
        expect(unmarked).toEqual([]);
        expect(await root.textContent()).toBe("");
        await expect(
            root.locator(
                "[aria-label], [aria-labelledby], [aria-roledescription], [title], title, desc",
            ),
        ).toHaveCount(0);
        await expect(root.locator("[class]")).toHaveCount(0);
        const styles = await inlineStyles(root);
        expect(styles.filter((name) => !STRUCTURAL.includes(name))).toEqual([]);
        expect(await foreignAttributes(root)).toEqual([]);
    });

    test("stacked horizontal bars, a brush on their band axis and the formatted tick labels", async ({
        page,
    }) => {
        await page.goto(`${PLAYGROUND}/contract-bare`);
        const root = page
            .getByTestId("contract-stacked")
            .locator('[data-charts-part="root"]');
        const bars = root.locator('[data-charts-part="bar"]');
        await expect(bars).toHaveCount(8);
        await expect(
            root.locator(
                '[data-charts-part="bar"][data-stacked][data-orientation="horizontal"]',
            ),
        ).toHaveCount(8);
        await expect(
            root.locator('[data-charts-part="bar"][data-series-index="1"]'),
        ).toHaveCount(4);
        // the brush of the band axis is drawn, with a handle on each end
        const brush = root.locator('[data-charts-part="brush"]');
        await expect(brush).toHaveAttribute("data-axis-id", "month");
        const handles = root.locator('[data-charts-part="brush-handle"]');
        await expect(handles).toHaveCount(2);
        await expect(handles.first()).toHaveAttribute("role", "slider");
        // dragging a handle moves its end of the range
        const before = await brush.boundingBox();
        const end = await root
            .locator('[data-charts-part="brush-handle"][data-edge="end"]')
            .boundingBox();
        const start = await root
            .locator('[data-charts-part="brush-handle"][data-edge="start"]')
            .boundingBox();
        if (!before || !end || !start) throw new Error("no brush box");
        // the handle nearer the plot's edge has room to move outwards
        const plot = await root
            .locator('[data-charts-part="plot"]')
            .boundingBox();
        if (!plot) throw new Error("no plot box");
        const low = start.y < end.y ? start : end;
        // a band handle snaps to the bands' edges: drag it one band (of four) further out
        const band = plot.height / 4;
        await page.mouse.move(low.x + low.width / 2, low.y + low.height / 2);
        await page.mouse.down();
        await page.mouse.move(
            low.x + low.width / 2,
            low.y + low.height / 2 - band,
            { steps: 4 },
        );
        await page.mouse.up();
        await expect
            .poll(async () => (await brush.boundingBox())?.height ?? 0)
            .toBeGreaterThan(before.height + band / 2);
        // hover, so the crosshair renders too
        await page.mouse.move(
            plot.x + plot.width / 4,
            plot.y + plot.height * 0.375,
        );
        await expect(
            root.locator('[data-charts-part="crosshair"]'),
        ).toBeAttached();

        const unmarked = await root.evaluate((element) =>
            [element, ...element.querySelectorAll("*")]
                .filter((node) => !node.hasAttribute("data-charts-part"))
                .map((node) => node.outerHTML.slice(0, 80)),
        );
        expect(unmarked).toEqual([]);
        // the one text of the adapter: the ticks' values, formatted by Intl, in their labels
        const labels = root.locator('[data-charts-part="axis-tick-label"]');
        await expect(labels).not.toHaveCount(0);
        const written = (await labels.allTextContents()).join("");
        expect(written).toContain("jan");
        expect(await root.textContent()).toBe(written);
        await expect(
            root.locator(
                "[aria-label], [aria-labelledby], [title], title, desc",
            ),
        ).toHaveCount(0);
        await expect(root.locator("[class]")).toHaveCount(0);
        const styles = await inlineStyles(root);
        expect(styles.filter((name) => !STRUCTURAL.includes(name))).toEqual([]);
        expect(await foreignAttributes(root)).toEqual([]);
    });

    test("no data: the empty state covers the plot, with nothing of its own", async ({
        page,
    }) => {
        await page.goto(`${PLAYGROUND}/contract-bare`);
        const root = page
            .getByTestId("contract-empty")
            .locator('[data-charts-part="root"]');
        const empty = root.locator('[data-charts-part="empty"]');
        await expect(empty).toBeAttached();
        const plot = await root
            .locator('[data-charts-part="plot"]')
            .boundingBox();
        const box = await empty.boundingBox();
        expect(box?.width).toBeCloseTo(plot?.width ?? 0, 0);
        expect(box?.height).toBeCloseTo(plot?.height ?? 0, 0);
        expect(await root.textContent()).toBe("");
        expect(
            await empty.evaluate((node) =>
                node
                    .getAttributeNames()
                    .filter(
                        (name) => name !== "style" && !name.startsWith("data-"),
                    ),
            ),
        ).toEqual([]);
        await expect(root.locator("[class]")).toHaveCount(0);
        const styles = await inlineStyles(root);
        expect(styles.filter((name) => !STRUCTURAL.includes(name))).toEqual([]);
        expect(await foreignAttributes(root)).toEqual([]);
    });

    for (const [testId, parts] of [
        ["contract-default", ID_PARTS],
        ["contract-default-format", [...ID_PARTS, ...VALUE_PARTS].sort()],
    ] as const) {
        test(`${testId}: parts with no children draw structure, the series' ids and Intl values only`, async ({
            page,
        }) => {
            await page.goto(`${PLAYGROUND}/contract-bare`);
            const root = page
                .getByTestId(testId)
                .locator('[data-charts-part="root"]');
            await expect(root.locator('[data-charts-part="bar"]')).toHaveCount(
                4,
            );
            // the page's last charts: the pointer reaches only what is in the viewport
            await root.scrollIntoViewIfNeeded();
            const box = await root
                .locator('[data-charts-part="plot"]')
                .boundingBox();
            if (!box) throw new Error("no plot box");
            // hover, so the default tooltip renders an item per series at that month
            await page.mouse.move(
                box.x + box.width / 2,
                box.y + box.height / 2,
            );
            await expect(
                root.locator('[data-charts-part="tooltip-item"]'),
            ).not.toHaveCount(0);
            for (const part of [
                "series",
                "area",
                "line",
                "point",
                "axis-line",
                "axis-tick-mark",
                "legend-item",
                "legend-marker",
                "tooltip-marker",
                "data-table-header",
                "data-table-sort",
                "data-table-row-header",
                "data-table-cell",
            ]) {
                await expect(
                    root.locator(`[data-charts-part="${part}"]`),
                    part,
                ).not.toHaveCount(0);
            }

            const unmarked = await root.evaluate((element) =>
                [element, ...element.querySelectorAll("*")]
                    .filter((node) => !node.hasAttribute("data-charts-part"))
                    .map((node) => node.outerHTML.slice(0, 80)),
            );
            expect(unmarked).toEqual([]);
            // the only text: the series' ids, and with a format the categories and values
            expect(await foreignTexts(root, X_FIELD)).toEqual([]);
            expect(await writingParts(root)).toEqual([...parts].sort());
            await expect(
                root.locator(
                    "[aria-label], [aria-labelledby], [aria-roledescription], [title], title, desc",
                ),
            ).toHaveCount(0);
            await expect(root.locator("[class]")).toHaveCount(0);
            const styles = await inlineStyles(root);
            expect(styles.filter((name) => !STRUCTURAL.includes(name))).toEqual(
                [],
            );
            expect(await foreignAttributes(root)).toEqual([]);
        });
    }

    for (const scenario of [
        "a11y-line",
        "a11y-scatter",
        "line-1m",
        "bars-composition",
        "custom-render",
        "scatter-300k",
        "line-1m-canvas",
    ]) {
        test(`${scenario}: styled through className and data-* only`, async ({
            page,
        }) => {
            await page.goto(`${PLAYGROUND}/${scenario}`);
            const roots = page.locator('[data-charts-part="root"]');
            await expect(
                roots.first().locator('[data-charts-part="plot"]'),
            ).toBeAttached();
            for (const root of await roots.all()) {
                const styles = await inlineStyles(root);
                expect(
                    styles.filter((name) => !STRUCTURAL.includes(name)),
                ).toEqual([]);
            }
        });
    }
});
