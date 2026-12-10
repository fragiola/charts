// The primitive contract in Svelte terms (packages/vue's tests/contract.test.ts, packages/react's
// tests/chart.test.tsx): a part attribute on every element, no text and no name of the library's
// own, boolean `data-*` present or absent, the `render` snippet, `bind:ref` and attachments,
// handlers composed internal first, `class` / `style` (values or functions of the state) merged
// under the structural style, structural style only.
import { formatAxisTicks, formatAxisValue } from "@fragiola/charts/format";
import { render } from "@testing-library/svelte";
import { tick } from "svelte";
import { describe, expect, it, vi } from "vitest";
import {
    Chart,
    type ChartContextValue,
    type ChartFormat,
    type SeriesSpec,
} from "../src/index.js";
import ContractChart from "./fixtures/contract-chart.svelte";
import InnerPartsChart from "./fixtures/inner-parts-chart.svelte";

type Scene = "bare" | "defaults" | "styled" | "render" | "wired";

function draw(scene: Scene, props: Record<string, unknown> = {}) {
    let chart: ChartContextValue | undefined;
    const result = render(ContractChart, {
        scene,
        capture: (value: ChartContextValue) => {
            chart = value;
        },
        ...props,
    });
    return {
        ...result,
        root: () => result.container.firstElementChild as HTMLElement,
        chart: () => {
            if (!chart) throw new Error("no chart");
            return chart;
        },
    };
}

const DEFAULT_ROWS = [
    { month: "Jan", revenue: 1200, cost: 800, units: 30, rate: 410 },
    { month: "Feb", revenue: 1800, cost: 950, units: 45, rate: 380 },
    { month: "Mar", revenue: 1500, cost: 1100, units: 38, rate: 520 },
    { month: "Apr", revenue: 2100, cost: 1000, units: 52, rate: 470 },
];
const DEFAULT_SERIES: readonly SeriesSpec[] = [
    { kind: "bar", x: "month", y: "cost" },
    { kind: "area", x: "month", y: "units" },
    { kind: "line", x: "month", y: "revenue" },
    { kind: "scatter", x: "month", y: "rate" },
];
const DEFAULT_PARTS = [
    "series",
    "bar",
    "area",
    "line",
    "point",
    "axis",
    "axis-line",
    "axis-tick",
    "axis-tick-mark",
    "legend",
    "legend-item",
    "legend-marker",
    "legend-label",
    "tooltip",
    "tooltip-item",
    "tooltip-marker",
    "tooltip-label",
];
const STRUCTURAL_STYLE = [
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

/** The `Intl` format of `@fragiola/charts/format`, as the app (or the `/format` entry) gives it. */
const intl: ChartFormat = {
    ticks: (axis, own) => formatAxisTicks(axis, { ...own, locale: "en-US" }),
    value: (axis, value, own) =>
        formatAxisValue(axis, value, { ...own, locale: "en-US" }),
};

function expectBare(root: Element) {
    const elements = [root, ...root.querySelectorAll("*")];
    expect(elements.length).toBeGreaterThan(10);
    expect(
        elements
            .filter((element) => !element.hasAttribute("data-charts-part"))
            .map((element) => element.outerHTML.slice(0, 80)),
    ).toEqual([]);
    expect(root.querySelectorAll("[class]")).toHaveLength(0);
    expect(root.hasAttribute("class")).toBe(false);
    expect(
        root.querySelectorAll(
            "[aria-label], [aria-labelledby], [aria-roledescription], [title], title, desc",
        ),
    ).toHaveLength(0);
    const styled = elements.flatMap((element) =>
        [...(element as HTMLElement).style]
            .filter((name) => !STRUCTURAL_STYLE.includes(name))
            .map(
                (name) =>
                    `${element.getAttribute("data-charts-part")}: ${name}`,
            ),
    );
    expect(styled).toEqual([]);
    for (const element of elements) {
        for (const attribute of element.getAttributeNames()) {
            if (attribute.startsWith("data-")) {
                expect(element.getAttribute(attribute), attribute).not.toBe(
                    "false",
                );
            }
        }
    }
}

/** The text a part writes, by the part that holds it (whitespace of a template aside). */
function textsOf(root: Element) {
    return [root, ...root.querySelectorAll("*")].flatMap((element) =>
        [...element.childNodes]
            .filter(
                (node) =>
                    node.nodeType === 3 &&
                    (node.textContent ?? "").trim() !== "",
            )
            .map((node) => ({
                part: element.getAttribute("data-charts-part") ?? "",
                text: node.textContent ?? "",
                seriesId:
                    element
                        .closest("[data-series-id]")
                        ?.getAttribute("data-series-id") ?? undefined,
            })),
    );
}

describe("the primitive contract", () => {
    it("marks every element it renders with data-charts-part, and renders no text or name", async () => {
        const { root, chart } = draw("bare");
        await tick();
        // a brush, a hover, a selection and the keyboard, so their parts render too
        chart().model.run("brush.set", {
            ranges: [{ axisId: "x", range: [200_000, 400_000] }],
        });
        chart().model.run("selection.set", {
            points: [{ seriesId: "a", index: 300 }],
        });
        chart().engine.run("hover-at", { x: 500, y: 190 });
        await tick();
        for (const part of [
            "root",
            "plot",
            "plot-clip",
            "layer",
            "series",
            "line",
            "axis",
            "axis-line",
            "axis-tick",
            "axis-tick-mark",
            "axis-tick-label",
            "gridlines",
            "gridline",
            "crosshair",
            "crosshair-line",
            "crosshair-marker",
            "selected-points",
            "point",
            "brush",
            "brush-handle",
            "tooltip",
            "legend",
            "legend-item",
            "live-region",
        ]) {
            expect(
                root().querySelector(`[data-charts-part="${part}"]`) ??
                    (root().getAttribute("data-charts-part") === part
                        ? root()
                        : null),
                part,
            ).not.toBeNull();
        }
        expectBare(root());
        expect(root().textContent?.trim()).toBe("");
    });

    it("has a part for every name of the namespace", () => {
        expect(Object.keys(Chart).sort()).toEqual([
            "Annotation",
            "Annotations",
            "Area",
            "Axis",
            "AxisLine",
            "AxisTick",
            "AxisTickLabel",
            "AxisTickMark",
            "AxisTicks",
            "Bar",
            "Bars",
            "Brush",
            "BrushHandle",
            "Crosshair",
            "CrosshairLine",
            "CrosshairMarker",
            "DataTable",
            "DataTableHeader",
            "DataTableSort",
            "Empty",
            "FocusIndicator",
            "Gridlines",
            "Guide",
            "Guides",
            "Layer",
            "Legend",
            "LegendItem",
            "LegendLabel",
            "LegendMarker",
            "Line",
            "LiveRegion",
            "Mark",
            "Marks",
            "Plot",
            "Point",
            "Points",
            "Root",
            "Rule",
            "Rules",
            "SelectedPoints",
            "Series",
            "Tooltip",
            "TooltipItem",
            "TooltipLabel",
            "TooltipMarker",
            "TooltipTitle",
            "TooltipValue",
        ]);
        for (const part of Object.values(Chart)) {
            expect(typeof part).toBe("function");
        }
    });

    it("the default structure keeps it: marked, unstyled, and its only text is the series' ids", async () => {
        const { root, chart } = draw("defaults", {
            rows: DEFAULT_ROWS,
            series: DEFAULT_SERIES,
        });
        await tick();
        chart().engine.run("hover-at", { x: 400, y: 200 });
        await tick();
        for (const part of DEFAULT_PARTS) {
            expect(
                root().querySelector(`[data-charts-part="${part}"]`),
                part,
            ).not.toBeNull();
        }
        expectBare(root());
        const written = textsOf(root());
        expect(written.length).toBeGreaterThan(0);
        for (const { part, text, seriesId } of written) {
            expect(["legend-label", "tooltip-label"], text).toContain(part);
            expect(text).toBe(seriesId);
        }
        for (const part of [
            "axis-tick-label",
            "tooltip-title",
            "tooltip-value",
        ]) {
            expect(
                root().querySelector(`[data-charts-part="${part}"]`),
                part,
            ).toBeNull();
        }
    });

    it("with a format, the default structure adds only its values and categories, each in its part", async () => {
        const { root, chart } = draw("defaults", {
            rows: DEFAULT_ROWS,
            series: DEFAULT_SERIES,
            format: intl,
        });
        await tick();
        chart().engine.run("hover-at", { x: 400, y: 200 });
        await tick();
        expectBare(root());
        const categories = DEFAULT_ROWS.map((row) => row.month);
        const number = new Intl.NumberFormat("en-US", {
            maximumFractionDigits: 20,
        });
        const seen = new Set<string>();
        for (const { part, text, seriesId } of textsOf(root())) {
            seen.add(part);
            if (part === "legend-label" || part === "tooltip-label") {
                expect(text).toBe(seriesId);
                continue;
            }
            expect(
                ["axis-tick-label", "tooltip-title", "tooltip-value"],
                text,
            ).toContain(part);
            if (categories.includes(text)) continue;
            expect(number.format(Number(text.replaceAll(",", "")))).toBe(text);
        }
        expect([...seen].sort()).toEqual([
            "axis-tick-label",
            "legend-label",
            "tooltip-label",
            "tooltip-title",
            "tooltip-value",
        ]);
    });

    it("writes booleans as present or absent data attributes", async () => {
        const { root } = draw("bare");
        await tick();
        const item = root().querySelector(
            '[data-charts-part="legend-item"]',
        ) as HTMLButtonElement;
        expect(item.hasAttribute("data-hidden")).toBe(false);
        expect(item.getAttribute("aria-pressed")).toBe("true");
        expect(item.getAttribute("type")).toBe("button");
        expect(item.getAttribute("data-series-index")).toBe("1");
        item.click();
        await tick();
        expect(item.getAttribute("data-hidden")).toBe("");
        expect(item.getAttribute("aria-pressed")).toBe("false");
    });

    it("merges class and style, values or functions of the state, under the structural style", async () => {
        const { root } = draw("styled");
        await tick();
        expect(root().className).toBe("chart");
        expect(root().style.position).toBe("relative");
        expect(root().style.color).toBe("red");
        const plot = root().querySelector(
            '[data-charts-part="plot"]',
        ) as SVGSVGElement;
        expect(plot.getAttribute("class")).toBe("plot");
        expect(plot.style.position).toBe("absolute");
        // a structural key wins over the app's; the app's other keys stay
        expect(plot.style.width).toBe("100%");
        expect(plot.style.opacity).toBe("0.9");
        expect(
            root().querySelector('[data-series-id="b"]')?.getAttribute("class"),
        ).toBe("series-b");
        const [first, second] = root().querySelectorAll(
            '[data-charts-part="line"]',
        ) as NodeListOf<SVGPathElement>;
        expect(first?.getAttribute("class")).toBe("line");
        expect(second?.getAttribute("class")).toBe("line second");
        expect(first?.style.strokeWidth).toBe("2");
        expect(second?.style.opacity).toBe("0.5");
        const gridline = root().querySelector('[data-charts-part="gridline"]');
        expect(gridline?.getAttribute("class")).toBe("grid");
    });

    it("replaces an element with the render snippet, which gets its props, state and children", async () => {
        const { root } = draw("render");
        await tick();
        expect(root().id).toBe("mine");
        expect(root().getAttribute("data-charts-part")).toBe("root");
        expect(root().getAttribute("data-own-zoomed")).toBe("false");
        expect(root().style.position).toBe("relative");
        // the children rendered inside the app's element
        expect(
            root().querySelector('[data-charts-part="plot"]'),
        ).not.toBeNull();
        const dashed = root().querySelectorAll(
            '[data-charts-part="line"][data-dashed]',
        );
        expect(dashed).toHaveLength(1);
        expect(dashed[0]?.getAttribute("data-series-id")).toBe("b");
        expect(dashed[0]?.getAttribute("d")).toMatch(/^M/);
    });

    it("binds refs, keeps attachments, composes handlers internal first, and leaves an undefined attribute's default", async () => {
        const refs: {
            plot?: SVGSVGElement | null | undefined;
            line?: Element | null | undefined;
        } = {};
        const attached: Element[] = [];
        let chart: ChartContextValue | undefined;
        const clicked = vi.fn((seriesId: string) =>
            chart?.model
                .get("chart-state")
                .series.find((entry) => entry.id === seriesId),
        );
        const { root, chart: current } = draw("wired", {
            refs,
            attached,
            clicked,
        });
        await tick();
        chart = current();
        const plot = root().querySelector('[data-charts-part="plot"]');
        expect(refs.plot).toBe(plot);
        expect(refs.line?.getAttribute("data-charts-part")).toBe("line");
        expect(attached).toEqual([plot]);
        // `role={undefined}` leaves the plot's own
        expect(plot?.getAttribute("role")).toBe("group");
        (
            root().querySelector(
                '[data-charts-part="legend-item"]',
            ) as HTMLButtonElement
        ).click();
        // the part's toggle ran first: the app's handler sees the series hidden
        expect(clicked).toHaveBeenCalledWith("a");
        expect(clicked.mock.results[0]?.value?.hidden).toBe(true);
    });
});

describe("the legend's and the tooltip's inner parts (Epic #68, Issue #67)", () => {
    const ROWS = DEFAULT_ROWS.map((row) => ({ ...row, low: row.cost / 2 }));
    const SERIES: readonly SeriesSpec[] = [
        { kind: "bar", x: "month", y: "cost", base: "low" },
        { kind: "line", x: "month", y: "revenue" },
        { kind: "scatter", x: "month", y: "rate" },
    ];

    async function drawInner(
        scene: "default" | "composed" | "styled" | "missing" | "outside",
        props: Record<string, unknown> = {},
    ) {
        let chart: ChartContextValue | undefined;
        const result = render(InnerPartsChart, {
            scene,
            rows: ROWS,
            series: SERIES,
            capture: (value: ChartContextValue) => {
                chart = value;
            },
            ...props,
        });
        await tick();
        return {
            root: result.container.firstElementChild as HTMLElement,
            unmount: result.unmount,
            /** hovers the bar at `index` of the first series */
            hoverBar: async (index: number) => {
                const bar = chart?.engine.get("view").series[0]?.bars[index];
                if (!bar) throw new Error("a bar");
                chart?.engine.run("hover-at", {
                    x: bar.x + bar.width / 2,
                    y: bar.y + bar.height / 2,
                });
                await tick();
            },
        };
    }

    const part = (root: Element, name: string) => [
        ...root.querySelectorAll(`[data-charts-part="${name}"]`),
    ];

    /** The legend's and the tooltip's markup while the pointer is on the second bar. */
    async function markupOf(
        scene: "default" | "composed",
        format?: ChartFormat,
    ) {
        const { root, unmount, hoverBar } = await drawInner(scene, { format });
        await hoverBar(1);
        // Svelte's anchors (comments) are its own bookkeeping, and the whitespace between tags
        // is each template's: the elements, attributes and text are the DOM compared
        const html = ["legend", "tooltip"].map((name) =>
            root
                .querySelector(`[data-charts-part="${name}"]`)
                ?.outerHTML.replace(/<!--[^>]*-->/g, "")
                .replace(/>\s+</g, "><"),
        );
        expectBare(root);
        const texts = textsOf(root);
        unmount();
        return { html, texts };
    }

    it("compose the default structure: the same DOM, with and without a format", async () => {
        for (const format of [undefined, intl]) {
            const own = await markupOf("composed", format);
            const fallback = await markupOf("default", format);
            expect(own.html[0]).toContain("legend-marker");
            expect(own.html[1]).toContain("tooltip-item");
            expect(own.html).toEqual(fallback.html);
        }
    });

    it("render unstyled and write only the ids and Intl values (decision 179)", async () => {
        const { html, texts } = await markupOf("composed", intl);
        // the bar's base is a second value with data-field; no point has a size or a ranked value
        expect(html[1]).toContain('data-field="base"');
        expect(html[1]).not.toContain('data-field="size"');
        const number = new Intl.NumberFormat("en-US", {
            maximumFractionDigits: 20,
        });
        for (const { part: name, text, seriesId } of texts) {
            if (name === "legend-label" || name === "tooltip-label") {
                expect(text).toBe(seriesId);
                continue;
            }
            expect(["tooltip-title", "tooltip-value"], text).toContain(name);
            if (DEFAULT_ROWS.some((row) => row.month === text)) continue;
            expect(number.format(Number(text.replaceAll(",", "")))).toBe(text);
        }
    });

    it("take class, style and render as functions of their state, and the app's text", async () => {
        const { root, hoverBar } = await drawInner("styled", { format: intl });
        expect(
            part(root, "legend-marker").map((marker) =>
                marker.getAttribute("class"),
            ),
        ).toEqual(["swatch-1", "swatch-2", "swatch-3"]);
        const label = part(root, "legend-label")[0] as HTMLElement | undefined;
        expect(label?.textContent?.trim()).toBe("COST");
        expect(label?.style.opacity).toBe("1");
        await hoverBar(1);
        const title = part(root, "tooltip-title")[0];
        expect(title?.tagName).toBe("SECTION");
        expect(title?.getAttribute("class")).toBe("title-point");
        expect(title?.textContent?.trim()).toBe("Month");
        const item = part(root, "tooltip-item")[0];
        expect(item?.tagName).toBe("P");
        expect(item?.getAttribute("data-own")).toBe("bar");
        expect(item?.hasAttribute("data-target")).toBe(true);
        expect(part(root, "tooltip-marker")[0]?.getAttribute("class")).toBe(
            "marker-bar",
        );
        expect(part(root, "tooltip-label")[0]?.textContent).toBe("Cost");
        const [value, base] = part(root, "tooltip-value");
        expect(value?.getAttribute("class")).toBe("value-950-y");
        expect(value?.textContent).toBe("950");
        expect(base?.getAttribute("class")).toBe("field-base");
        expect(base?.getAttribute("data-field")).toBe("base");
        expect(base?.textContent).toBe("from 475");
    });

    it("a value of a field the point does not have renders nothing", async () => {
        const { root, hoverBar } = await drawInner("missing");
        await hoverBar(0);
        // no format: the values are empty, and the size is not there at all
        expect(
            part(root, "tooltip-value").map((value) => [
                value.getAttribute("data-field"),
                value.textContent,
            ]),
        ).toEqual([
            ["base", ""],
            [null, ""],
        ]);
    });

    it("say where they belong when used outside it", () => {
        const spy = vi.spyOn(console, "error").mockImplementation(() => {});
        for (const [outside, container] of [
            ["LegendMarker", "LegendItem"],
            ["LegendLabel", "LegendItem"],
            ["TooltipTitle", "Tooltip"],
            ["TooltipMarker", "TooltipItem"],
            ["TooltipLabel", "TooltipItem"],
        ] as const) {
            expect(() =>
                render(InnerPartsChart, {
                    scene: "outside",
                    rows: ROWS,
                    series: SERIES,
                    outside,
                }),
            ).toThrow(`Chart.${outside} must be inside <Chart.${container}>`);
        }
        spy.mockRestore();
    });
});
