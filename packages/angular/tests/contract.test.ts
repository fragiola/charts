// The primitive contract in Angular terms (guidelines components/primitives.md, "In Vue and
// Angular"), as packages/react's tests/chart.test.tsx checks it: a part attribute on every
// element, no text and no name of the library's own, boolean `data-*` present or absent, the
// directive on the app's own element (Angular's `render`), its class and style kept under the
// structural style, handlers composed internal first.
import { Component, ElementRef, signal, viewChild } from "@angular/core";
import { formatAxisTicks, formatAxisValue } from "@fragiola/charts/format";
import { describe, expect, it, vi } from "vitest";
import {
    CHART,
    type ChartContextValue,
    type ChartFormat,
    type SeriesSpec,
} from "../src/index.ts";
import { createData, fakeHost, LINES } from "./fixtures/chart.ts";
import { render, settle } from "./fixtures/render.ts";

@Component({
    imports: [CHART],
    template: `
        <div chartRoot [document]="document" [data]="data" [host]="host" [insets]="insets" [chartRef]="capture">
            <svg chartPlot>
                <svg:g chartGridlines axisId="y" />
                <svg:g chartSeries><svg:path *chartSeriesTemplate chartLine /></svg:g>
                <svg:g chartAxis axisId="x"><svg:line chartAxisLine /></svg:g>
                <svg:g chartAxis axisId="y">
                    <svg:line chartAxisLine />
                    <svg:g *chartAxisTicks="let tick" [chartAxisTick]="tick"><svg:line chartAxisTickMark /><svg:text chartAxisTickLabel /></svg:g>
                </svg:g>
                <svg:g chartAxis axisId="x" edge="top"><svg:g *chartAxisTicks="let tick" [chartAxisTick]="tick"><svg:line chartAxisTickMark /></svg:g></svg:g>
                <svg:g chartCrosshair scope="axis">
                    <svg:line chartCrosshairLine axisId="x" />
                    <svg:line chartCrosshairLine axisId="y" />
                    <svg:circle chartCrosshairMarker />
                </svg:g>
                <svg:g chartSelectedPoints />
                <svg:circle chartFocusIndicator />
                <svg:rect chartFocusIndicator />
                <svg:rect chartBrush />
                <svg:rect chartBrushHandle edge="start" />
                <svg:rect chartBrushHandle edge="end" />
            </svg>
            <div chartTooltip scope="axis"><span data-charts-part="app"></span></div>
            <div chartEmpty></div>
            <div chartLegend><button *chartLegendTemplate="let series" [chartLegendItem]="series.id"></button></div>
        </div>
    `,
})
class Bare {
    document = LINES;
    data = createData();
    host = fakeHost();
    insets = { start: 40, bottom: 20 };
    chart: ChartContextValue | null = null;
    capture = (chart: ChartContextValue | null) => {
        this.chart = chart;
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

@Component({
    imports: [CHART],
    template: `
        <div chartRoot [rows]="rows" [series]="series" [host]="host" [format]="format()" [chartRef]="capture">
            <svg chartPlot>
                <svg:g chartSeries />
                <svg:g chartAxis axisId="x" />
                <svg:g chartAxis axisId="y" />
            </svg>
            <div chartLegend></div>
            <div chartTooltip scope="axis"></div>
        </div>
    `,
})
class Defaults {
    rows = DEFAULT_ROWS;
    series = DEFAULT_SERIES;
    host = fakeHost();
    format = signal<ChartFormat | undefined>(undefined);
    chart: ChartContextValue | null = null;
    capture = (chart: ChartContextValue | null) => {
        this.chart = chart;
    };
}

/** The elements of a chart: the root and everything inside it, Angular's comments aside. */
function elementsOf(container: Element): Element[] {
    const root = container.querySelector('[data-charts-part="root"]');
    return root ? [root, ...root.querySelectorAll("*")] : [];
}

function expectBare(container: Element) {
    const elements = elementsOf(container);
    expect(elements.length).toBeGreaterThan(10);
    expect(
        elements
            .filter((element) => !element.hasAttribute("data-charts-part"))
            .map((element) => element.outerHTML.slice(0, 80)),
    ).toEqual([]);
    expect(
        elements.filter((element) => element.hasAttribute("class")),
    ).toHaveLength(0);
    expect(
        elements.filter((element) =>
            element.matches(
                "[aria-label], [aria-labelledby], [aria-roledescription], [title], title, desc",
            ),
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
            // Angular adds nothing of its own: no encapsulation or reflection attributes
            expect(attribute, attribute).not.toMatch(/^(_ng|ng-)/);
        }
    }
}

function textsOf(container: Element) {
    return elementsOf(container).flatMap((element) =>
        [...element.childNodes]
            .filter(
                (node) =>
                    node.nodeType === 3 && node.textContent?.trim() !== "",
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
        const { fixture, component, element } = await render(Bare);
        // a brush, a hover, a selection and the keyboard, so their parts render too
        component.chart?.model.run("brush.set", {
            ranges: [{ axisId: "x", range: [200_000, 400_000] }],
        });
        component.chart?.model.run("selection.set", {
            points: [{ seriesId: "a", index: 300 }],
        });
        component.chart?.engine.run("hover-at", { x: 500, y: 190 });
        await settle(fixture);
        for (const part of [
            "axis-line",
            "axis-tick",
            "axis-tick-mark",
            "axis-tick-label",
            "brush",
            "brush-handle",
            "crosshair",
            "crosshair-line",
            "crosshair-marker",
            "selected-points",
            "point",
            "tooltip",
            "legend",
            "legend-item",
            "gridlines",
            "gridline",
            "line",
            "plot-clip",
        ]) {
            expect(
                element.querySelector(`[data-charts-part="${part}"]`),
                part,
            ).not.toBeNull();
        }
        expectBare(element);
        expect(element.textContent?.trim()).toBe("");
    });

    it("the default structure keeps it: marked, unstyled, and its only text is the series' ids", async () => {
        const { fixture, component, element } = await render(Defaults);
        component.chart?.engine.run("hover-at", { x: 400, y: 200 });
        await settle(fixture);
        for (const part of DEFAULT_PARTS) {
            expect(
                element.querySelector(`[data-charts-part="${part}"]`),
                part,
            ).not.toBeNull();
        }
        expectBare(element);
        const written = textsOf(element);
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
                element.querySelector(`[data-charts-part="${part}"]`),
                part,
            ).toBeNull();
        }
    });

    it("with a format, the default structure adds only its values and categories, each in its part", async () => {
        const { fixture, component, element } = await render(Defaults);
        component.format.set(intl);
        await settle(fixture);
        component.chart?.engine.run("hover-at", { x: 400, y: 200 });
        await settle(fixture);
        expectBare(element);
        const categories = DEFAULT_ROWS.map((row) => row.month);
        const number = new Intl.NumberFormat("en-US", {
            maximumFractionDigits: 20,
        });
        const seen = new Set<string>();
        for (const { part, text, seriesId } of textsOf(element)) {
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
        const { fixture, element } = await render(Bare);
        const item = element.querySelector(
            '[data-charts-part="legend-item"]',
        ) as HTMLElement;
        expect(item.hasAttribute("data-hidden")).toBe(false);
        expect(item.getAttribute("aria-pressed")).toBe("true");
        expect(item.getAttribute("type")).toBe("button");
        expect(item.getAttribute("data-series-index")).toBe("1");
        item.click();
        await settle(fixture);
        expect(item.getAttribute("data-hidden")).toBe("");
        expect(item.getAttribute("aria-pressed")).toBe("false");
    });

    it("keeps the app's class, style and attributes on its elements, under the structural style", async () => {
        @Component({
            imports: [CHART],
            template: `
                <div chartRoot class="chart" style="position: static; color: red" [document]="document" [data]="data" [host]="host" [style.width.px]="300">
                    <svg chartPlot class="plot" role="img" tabindex="-1">
                        <svg:g chartSeries itemClass="series"><svg:path *chartSeriesTemplate chartLine class="line" style="opacity: 0.5" fill="red" /></svg:g>
                        <svg:g chartGridlines axisId="y" lineClass="grid" />
                    </svg>
                </div>
            `,
        })
        class Styled {
            document = LINES;
            data = createData();
            host = fakeHost();
        }
        const { element } = await render(Styled);
        const root = element.querySelector(
            '[data-charts-part="root"]',
        ) as HTMLElement;
        expect(root.className).toBe("chart");
        expect(root.style.position).toBe("relative");
        expect(root.style.color).toBe("red");
        expect(root.style.width).toBe("300px");
        const plot = root.querySelector(
            '[data-charts-part="plot"]',
        ) as SVGElement;
        expect(plot.getAttribute("class")).toBe("plot");
        expect(plot.getAttribute("role")).toBe("img");
        expect(plot.getAttribute("tabindex")).toBe("-1");
        expect(plot.style.position).toBe("absolute");
        expect(plot.style.touchAction).toBe("none");
        expect(
            root.querySelector('[data-series-id="b"]')?.getAttribute("class"),
        ).toBe("series");
        const path = root.querySelector(
            '[data-charts-part="line"]',
        ) as SVGPathElement;
        expect(path.getAttribute("class")).toBe("line");
        expect(path.getAttribute("fill")).toBe("red");
        expect(path.style.opacity).toBe("0.5");
        const gridline = root.querySelector('[data-charts-part="gridline"]');
        expect(gridline?.getAttribute("class")).toBe("grid");
    });

    it("is the app's element: a template reference, the part's state through exportAs, handlers internal first", async () => {
        const clicked = vi.fn();
        @Component({
            imports: [CHART],
            template: `
                <div chartRoot #root="chartRoot" [document]="document" [data]="data" [host]="host">
                    <svg chartPlot #plot #part="chartPlot" [attr.data-level]="part.state().focusLevel"></svg>
                    <div chartLegend>
                        <button *chartLegendTemplate="let series" [chartLegendItem]="series.id" (click)="clicked(root.chart().model.get('chart-state').series[0]?.hidden)"></button>
                    </div>
                </div>
            `,
        })
        class Referenced {
            document = LINES;
            data = createData();
            host = fakeHost();
            clicked = clicked;
            readonly plot = viewChild.required<string, ElementRef<SVGElement>>(
                "plot",
                { read: ElementRef },
            );
        }
        const { component, element } = await render(Referenced);
        expect(
            component.plot().nativeElement.getAttribute("data-charts-part"),
        ).toBe("plot");
        expect(component.plot().nativeElement.getAttribute("data-level")).toBe(
            "chart",
        );
        (
            element.querySelector(
                '[data-charts-part="legend-item"]',
            ) as HTMLElement
        ).click();
        // the part's toggle ran first: the app's handler sees the series hidden
        expect(clicked).toHaveBeenCalledWith(true);
    });
});

const INNER_ROWS = DEFAULT_ROWS.map((row) => ({ ...row, low: row.cost / 2 }));
const INNER_SERIES: readonly SeriesSpec[] = [
    { kind: "bar", x: "month", y: "cost", base: "low" },
    { kind: "line", x: "month", y: "revenue" },
    { kind: "scatter", x: "month", y: "rate" },
];

/** The legend and the tooltip as their defaults. */
@Component({
    imports: [CHART],
    template: `
        <div chartRoot [rows]="rows" [series]="series" [host]="host" [format]="format()" [chartRef]="capture">
            <svg chartPlot><svg:g chartSeries /></svg>
            <div chartLegend></div>
            <div chartTooltip scope="axis"></div>
        </div>
    `,
})
class InnerDefaults {
    rows = INNER_ROWS;
    series = INNER_SERIES;
    host = fakeHost();
    format = signal<ChartFormat | undefined>(undefined);
    chart: ChartContextValue | null = null;
    capture = (chart: ChartContextValue | null) => {
        this.chart = chart;
    };
}

/** The same legend and tooltip, composed from the inner parts on the app's elements. */
@Component({
    imports: [CHART],
    template: `
        <div chartRoot [rows]="rows" [series]="series" [host]="host" [format]="format()" [chartRef]="capture">
            <svg chartPlot><svg:g chartSeries /></svg>
            <div chartLegend>
                <button *chartLegendTemplate="let series" [chartLegendItem]="series.id"><span chartLegendMarker></span><span chartLegendLabel></span></button>
            </div>
            <div chartTooltip scope="axis" #tooltip="chartTooltip">
                @if (format()) {<div chartTooltipTitle></div>}
                @for (point of tooltip.state()?.points ?? []; track point.seriesId) {
                    <div [chartTooltipItem]="point">
                        <span chartTooltipMarker></span><span chartTooltipLabel></span>
                        @if (format()) {
                            <span chartTooltipValue></span>
                            <span chartTooltipValue [field]="'base'"></span>
                            <span chartTooltipValue [field]="'size'"></span>
                            <span chartTooltipValue [field]="'value'"></span>
                        }
                    </div>
                }
            </div>
        </div>
    `,
})
class InnerComposed extends InnerDefaults {}

/** The legend's and the tooltip's markup while the pointer is on the second bar. */
async function innerMarkupOf(
    type: typeof InnerDefaults,
    format: ChartFormat | undefined,
) {
    const { fixture, component, element } = await render(type);
    component.format.set(format);
    await settle(fixture);
    const bar = component.chart?.engine.get("view").series[0]?.bars[1];
    if (!bar) throw new Error("a bar");
    component.chart?.engine.run("hover-at", {
        x: bar.x + bar.width / 2,
        y: bar.y + bar.height / 2,
    });
    await settle(fixture);
    expectBare(element);
    // the app's elements keep their directive's attribute (`chartlegendmarker=""`; the fields are
    // bound, so no `field` attribute), and Angular's control flow leaves its comments: the markup
    // without them
    const html = ["legend", "tooltip"].map((name) =>
        (element.querySelector(`[data-charts-part="${name}"]`)?.outerHTML ?? "")
            .replace(/<!--[^>]*-->/g, "")
            .replace(/ chart[a-z]+=""/g, ""),
    );
    const texts = textsOf(element);
    fixture.destroy();
    return { html, texts };
}

/** Which inner part `Outside` renders outside its container. */
let outside = 0;

@Component({
    imports: [CHART],
    template: `
        <div chartRoot [rows]="rows" [series]="series" [host]="host">
            @switch (part) {
                @case (0) {<span chartLegendMarker></span>}
                @case (1) {<span chartLegendLabel></span>}
                @case (2) {<div chartTooltipTitle></div>}
                @case (3) {<span chartTooltipMarker></span>}
                @case (4) {<span chartTooltipLabel></span>}
                @case (5) {<span chartTooltipValue></span>}
            }
        </div>
    `,
})
class Outside {
    rows = INNER_ROWS;
    series = INNER_SERIES;
    host = fakeHost();
    part = outside;
}

describe("the legend's and the tooltip's inner parts (Epic #68, Issue #67)", () => {
    it("compose the default structure: the same markup, with and without a format", async () => {
        for (const format of [undefined, intl]) {
            const own = await innerMarkupOf(InnerComposed, format);
            const fallback = await innerMarkupOf(InnerDefaults, format);
            expect(own.html[0]).toContain("legend-marker");
            expect(own.html[1]).toContain("tooltip-item");
            expect(own.html).toEqual(fallback.html);
        }
    });

    it("render unstyled and write only the ids and Intl values (decision 179)", async () => {
        const { html, texts } = await innerMarkupOf(InnerComposed, intl);
        expect(html[1]).toContain('data-field="base"');
        expect(html[1]).not.toContain('data-field="size"');
        const number = new Intl.NumberFormat("en-US", {
            maximumFractionDigits: 20,
        });
        for (const { part, text, seriesId } of texts) {
            if (part === "legend-label" || part === "tooltip-label") {
                expect(text).toBe(seriesId);
                continue;
            }
            expect(["tooltip-title", "tooltip-value"], text).toContain(part);
            if (DEFAULT_ROWS.some((row) => row.month === text)) continue;
            expect(number.format(Number(text.replaceAll(",", "")))).toBe(text);
        }
    });

    it("keep the app's class, style and text, and give their state through exportAs", async () => {
        @Component({
            imports: [CHART],
            template: `
                <div chartRoot [rows]="rows" [series]="series" [host]="host" [format]="format" [chartRef]="capture">
                    <svg chartPlot><svg:g chartSeries /></svg>
                    <div chartLegend>
                        <button *chartLegendTemplate="let series" [chartLegendItem]="series.id">
                            <span chartLegendMarker #marker="chartLegendMarker" [class]="'swatch-' + marker.state().seriesIndex"></span>
                            <span chartLegendLabel style="opacity: 0.5">{{ series.id.toUpperCase() }}</span>
                        </button>
                    </div>
                    <div chartTooltip #tooltip="chartTooltip">
                        <section chartTooltipTitle #title="chartTooltipTitle" [class]="'title-' + title.state()?.scope">Month</section>
                        @if (tooltip.state()?.target; as target) {
                            <p [chartTooltipItem]="target" #item="chartTooltipItem" [attr.data-own]="item.state().kind">
                                <span chartTooltipMarker #mark="chartTooltipMarker" [class]="'marker-' + mark.state().kind"></span>
                                <span chartTooltipLabel>Cost</span>
                                <span chartTooltipValue #value="chartTooltipValue" [class]="'value-' + value.state()?.value + '-' + value.state()?.axisId"></span>
                                <span chartTooltipValue field="base" #base="chartTooltipValue" [class]="'field-' + base.state()?.field">from {{ target.fields?.["base"] }}</span>
                            </p>
                        }
                    </div>
                </div>
            `,
        })
        class Own {
            rows = INNER_ROWS;
            series = INNER_SERIES;
            host = fakeHost();
            format = intl;
            chart: ChartContextValue | null = null;
            capture = (chart: ChartContextValue | null) => {
                this.chart = chart;
            };
        }
        const { fixture, component, element } = await render(Own);
        const markers = [
            ...element.querySelectorAll('[data-charts-part="legend-marker"]'),
        ];
        expect(markers.map((marker) => marker.getAttribute("class"))).toEqual([
            "swatch-1",
            "swatch-2",
            "swatch-3",
        ]);
        expect(markers[0]?.getAttribute("aria-hidden")).toBe("true");
        const label = element.querySelector(
            '[data-charts-part="legend-label"]',
        ) as HTMLElement;
        expect(label.textContent?.trim()).toBe("COST");
        expect(label.style.opacity).toBe("0.5");
        const bar = component.chart?.engine.get("view").series[0]?.bars[1];
        if (!bar) throw new Error("a bar");
        component.chart?.engine.run("hover-at", {
            x: bar.x + bar.width / 2,
            y: bar.y + bar.height / 2,
        });
        await settle(fixture);
        const title = element.querySelector(
            '[data-charts-part="tooltip-title"]',
        );
        expect(title?.tagName).toBe("SECTION");
        expect(title?.getAttribute("class")).toBe("title-point");
        expect(title?.textContent?.trim()).toBe("Month");
        const item = element.querySelector('[data-charts-part="tooltip-item"]');
        expect(item?.tagName).toBe("P");
        expect(item?.getAttribute("data-own")).toBe("bar");
        expect(item?.hasAttribute("data-target")).toBe(true);
        expect(
            element
                .querySelector('[data-charts-part="tooltip-marker"]')
                ?.getAttribute("class"),
        ).toBe("marker-bar");
        expect(
            element
                .querySelector('[data-charts-part="tooltip-label"]')
                ?.textContent?.trim(),
        ).toBe("Cost");
        const [value, base] = [
            ...element.querySelectorAll('[data-charts-part="tooltip-value"]'),
        ];
        expect(value?.getAttribute("class")).toBe("value-950-y");
        expect(value?.textContent?.trim()).toBe("950");
        expect(base?.getAttribute("class")).toBe("field-base");
        expect(base?.getAttribute("data-field")).toBe("base");
        expect(base?.textContent?.trim()).toBe("from 475");
    });

    it("a value of a field the point does not have is taken out of the document", async () => {
        @Component({
            imports: [CHART],
            template: `
                <div chartRoot [rows]="rows" [series]="series" [host]="host" [chartRef]="capture">
                    <svg chartPlot><svg:g chartSeries /></svg>
                    <div chartTooltip #tooltip="chartTooltip">
                        @if (tooltip.state()?.target; as target) {
                            <div [chartTooltipItem]="target">
                                <span chartTooltipValue field="size"></span>
                                <span chartTooltipValue field="base"></span>
                                <span chartTooltipValue></span>
                            </div>
                        }
                    </div>
                </div>
            `,
        })
        class Missing {
            rows = INNER_ROWS;
            series = INNER_SERIES;
            host = fakeHost();
            chart: ChartContextValue | null = null;
            capture = (chart: ChartContextValue | null) => {
                this.chart = chart;
            };
        }
        const { fixture, component, element } = await render(Missing);
        const bar = component.chart?.engine.get("view").series[0]?.bars[0];
        if (!bar) throw new Error("a bar");
        component.chart?.engine.run("hover-at", {
            x: bar.x + bar.width / 2,
            y: bar.y + bar.height / 2,
        });
        await settle(fixture);
        // no format: the values are empty, and the size is not in the document
        expect(
            [
                ...element.querySelectorAll(
                    '[data-charts-part="tooltip-value"]',
                ),
            ].map((value) => [
                value.getAttribute("data-field"),
                value.textContent?.trim(),
            ]),
        ).toEqual([
            ["base", ""],
            [null, ""],
        ]);
    });

    it("say where they belong when used outside it", async () => {
        const cases = [
            "chartLegendMarker] must be inside [chartLegendItem]",
            "chartLegendLabel] must be inside [chartLegendItem]",
            "chartTooltipTitle] must be inside [chartTooltip]",
            "chartTooltipMarker] must be inside [chartTooltipItem]",
            "chartTooltipLabel] must be inside [chartTooltipItem]",
            "chartTooltipValue] must be inside [chartTooltip]",
        ];
        for (const [index, message] of cases.entries()) {
            outside = index;
            await expect(render(Outside), message).rejects.toThrow(message);
        }
    });
});
