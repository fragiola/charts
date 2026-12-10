// The primitive contract in Vue terms (guidelines components/primitives.md, "In Vue and
// Angular"), as packages/react's tests/chart.test.tsx checks it: a part attribute on every
// element, no text and no name of the library's own, boolean `data-*` present or absent, `as` and
// the `#render` slot, template refs, listeners composed internal first, plain `class` / `style`
// merged under the structural style, structural style only.
import { formatAxisTicks, formatAxisValue } from "@fragiola/charts/format";
import { mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick, ref } from "vue";
import {
    Chart,
    type ChartContextValue,
    type ChartFormat,
    type ChartLegendItemState,
    type ChartTooltipItemState,
    type ChartTooltipState,
    type ChartTooltipValueState,
    type SeriesSpec,
    type Tick,
} from "../src/index.ts";
import { Capture, createData, fakeHost, LINES } from "./fixtures/chart.ts";

const line = () => [h(Chart.Line)];

const bareTick = ({ tick }: { tick: Tick }) => [
    h(Chart.AxisTick, { tick }, () => [
        h(Chart.AxisTickMark),
        h(Chart.AxisTickLabel),
    ]),
];

/** Every part, each bare. */
function bare(into: { current: ChartContextValue | null }) {
    return mount(
        () =>
            h(
                Chart.Root,
                {
                    document: LINES,
                    data: createData(),
                    host: fakeHost(),
                    insets: { start: 40, bottom: 20 },
                    annotations: [
                        { id: "goal", kind: "line", axisId: "y", value: 2 },
                        {
                            id: "span",
                            kind: "band",
                            ranges: [
                                { axisId: "x", range: [100_000, 300_000] },
                            ],
                        },
                        {
                            id: "note",
                            kind: "point",
                            at: { seriesId: "a", index: 10 },
                        },
                    ],
                },
                () => [
                    h(Capture, { into }),
                    h(Chart.Plot, null, () => [
                        h(Chart.Gridlines, { axisId: "y" }),
                        h(Chart.Annotations),
                        h(Chart.Series, null, { default: line }),
                        h(Chart.Axis, { axisId: "x" }, () => [
                            h(Chart.AxisLine),
                        ]),
                        h(Chart.Axis, { axisId: "y" }, () => [
                            h(Chart.AxisLine),
                            h(Chart.AxisTicks, null, { default: bareTick }),
                        ]),
                        h(Chart.Axis, { axisId: "x", edge: "top" }, () => [
                            h(Chart.AxisTicks),
                        ]),
                        h(Chart.Crosshair, { scope: "axis" }, () => [
                            h(Chart.CrosshairLine, { axisId: "x" }),
                            h(Chart.CrosshairLine, { axisId: "y" }),
                            h(Chart.CrosshairMarker),
                        ]),
                        h(Chart.SelectedPoints),
                        h(Chart.FocusIndicator),
                        h(Chart.Brush),
                        h(Chart.BrushHandle, { edge: "start" }),
                        h(Chart.BrushHandle, { edge: "end" }),
                    ]),
                    h(Chart.Tooltip, { scope: "axis" }, () => []),
                    h(Chart.Empty),
                    h(Chart.Legend, null, {
                        default: ({ series }: { series: { id: string } }) => [
                            h(Chart.LegendItem, { seriesId: series.id }),
                        ],
                    }),
                ],
            ),
        { attachTo: document.body },
    );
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

/** Every part that draws default structure, with no slot. */
function defaults(
    into: { current: ChartContextValue | null },
    format?: ChartFormat,
) {
    return mount(
        () =>
            h(
                Chart.Root,
                {
                    rows: DEFAULT_ROWS,
                    series: DEFAULT_SERIES,
                    host: fakeHost(),
                    format,
                },
                () => [
                    h(Capture, { into }),
                    h(Chart.Plot, null, () => [
                        h(Chart.Series),
                        h(Chart.Axis, { axisId: "x" }),
                        h(Chart.Axis, { axisId: "y" }),
                    ]),
                    h(Chart.Legend),
                    h(Chart.Tooltip, { scope: "axis" }),
                ],
            ),
        { attachTo: document.body },
    );
}

function expectBare(container: Element) {
    const elements = [container, ...container.querySelectorAll("*")];
    expect(elements.length).toBeGreaterThan(10);
    expect(
        elements
            .filter((element) => !element.hasAttribute("data-charts-part"))
            .map((element) => element.outerHTML.slice(0, 80)),
    ).toEqual([]);
    expect(container.querySelectorAll("[class]")).toHaveLength(0);
    expect(
        container.querySelectorAll(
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

function textsOf(container: Element) {
    return [...container.querySelectorAll("*")].flatMap((element) =>
        [...element.childNodes]
            .filter((node) => node.nodeType === 3 && node.textContent !== "")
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
        const into = { current: null as ChartContextValue | null };
        const wrapper = bare(into);
        await nextTick();
        // a brush, a hover, a selection and the keyboard, so their parts render too
        into.current?.model.run("brush.set", {
            ranges: [{ axisId: "x", range: [200_000, 400_000] }],
        });
        into.current?.model.run("selection.set", {
            points: [{ seriesId: "a", index: 300 }],
        });
        into.current?.engine.run("hover-at", { x: 500, y: 190 });
        await nextTick();
        const container = wrapper.element as HTMLElement;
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
            "annotations",
            "annotation",
        ]) {
            expect(
                container.querySelector(`[data-charts-part="${part}"]`),
                part,
            ).not.toBeNull();
        }
        expectBare(container);
        expect(container.textContent).toBe("");
    });

    it("the default structure keeps it: marked, unstyled, and its only text is the series' ids", async () => {
        const into = { current: null as ChartContextValue | null };
        const wrapper = defaults(into);
        await nextTick();
        into.current?.engine.run("hover-at", { x: 400, y: 200 });
        await nextTick();
        const container = wrapper.element as HTMLElement;
        for (const part of DEFAULT_PARTS) {
            expect(
                container.querySelector(`[data-charts-part="${part}"]`),
                part,
            ).not.toBeNull();
        }
        expectBare(container);
        const written = textsOf(container);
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
                container.querySelector(`[data-charts-part="${part}"]`),
                part,
            ).toBeNull();
        }
    });

    it("with a format, the default structure adds only its values and categories, each in its part", async () => {
        const into = { current: null as ChartContextValue | null };
        const wrapper = defaults(into, intl);
        await nextTick();
        into.current?.engine.run("hover-at", { x: 400, y: 200 });
        await nextTick();
        const container = wrapper.element as HTMLElement;
        expectBare(container);
        const categories = DEFAULT_ROWS.map((row) => row.month);
        const number = new Intl.NumberFormat("en-US", {
            maximumFractionDigits: 20,
        });
        const seen = new Set<string>();
        for (const { part, text, seriesId } of textsOf(container)) {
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
        const wrapper = bare({ current: null });
        await nextTick();
        const item = wrapper.element.querySelector(
            '[data-charts-part="legend-item"]',
        ) as HTMLElement;
        expect(item.hasAttribute("data-hidden")).toBe(false);
        expect(item.getAttribute("aria-pressed")).toBe("true");
        expect(item.getAttribute("type")).toBe("button");
        expect(item.getAttribute("data-series-index")).toBe("1");
        item.click();
        await nextTick();
        expect(item.getAttribute("data-hidden")).toBe("");
        expect(item.getAttribute("aria-pressed")).toBe("false");
    });

    it("merges plain class and style under the structural style", async () => {
        const wrapper = mount(
            () =>
                h(
                    Chart.Root,
                    {
                        document: LINES,
                        data: createData(),
                        host: fakeHost(),
                        class: "chart",
                        style: { position: "static", color: "red" },
                    },
                    () => [
                        h(Chart.Plot, { class: "plot" }, () => [
                            h(
                                Chart.Series,
                                { itemClass: "series" },
                                {
                                    default: () => [
                                        h(Chart.Line, {
                                            class: "line",
                                            style: "opacity: 0.5",
                                        }),
                                    ],
                                },
                            ),
                            h(Chart.Gridlines, {
                                axisId: "y",
                                lineClass: "grid",
                            }),
                        ]),
                    ],
                ),
            { attachTo: document.body },
        );
        await nextTick();
        const root = wrapper.element as HTMLElement;
        expect(root.className).toBe("chart");
        expect(root.style.position).toBe("relative");
        expect(root.style.color).toBe("red");
        const plot = root.querySelector(
            '[data-charts-part="plot"]',
        ) as SVGElement;
        expect(plot.getAttribute("class")).toBe("plot");
        expect(plot.style.position).toBe("absolute");
        expect(plot.style.touchAction).toBe("none");
        expect(
            root.querySelector('[data-series-id="b"]')?.getAttribute("class"),
        ).toBe("series");
        const path = root.querySelector(
            '[data-charts-part="line"]',
        ) as SVGPathElement;
        expect(path.getAttribute("class")).toBe("line");
        expect(path.style.opacity).toBe("0.5");
        const gridline = root.querySelector('[data-charts-part="gridline"]');
        expect(gridline?.getAttribute("class")).toBe("grid");
    });

    it("replaces an element with `as` or the #render slot, keeping its props", async () => {
        const wrapper = mount(
            () =>
                h(
                    Chart.Root,
                    {
                        document: LINES,
                        data: createData(),
                        host: fakeHost(),
                        as: "section",
                        id: "mine",
                    },
                    () => [
                        h(Chart.Plot, null, () => [
                            h(Chart.Series, null, {
                                default: () => [
                                    h(Chart.Line, null, {
                                        render: ({
                                            props,
                                            state,
                                        }: {
                                            props: Record<string, unknown>;
                                            state: { seriesId: string };
                                        }) => [
                                            h("path", {
                                                ...props,
                                                "data-dashed":
                                                    state.seriesId === "b"
                                                        ? ""
                                                        : undefined,
                                            }),
                                        ],
                                    }),
                                ],
                            }),
                        ]),
                    ],
                ),
            { attachTo: document.body },
        );
        await nextTick();
        const root = wrapper.element as HTMLElement;
        expect(root.tagName).toBe("SECTION");
        expect(root.id).toBe("mine");
        const dashed = root.querySelectorAll(
            '[data-charts-part="line"][data-dashed]',
        );
        expect(dashed).toHaveLength(1);
        expect(dashed[0]?.getAttribute("data-series-id")).toBe("b");
    });

    it("takes template refs and composes listeners, internal first", async () => {
        const plot = ref<{ $el: Element } | Element | null>(null);
        const onClick = vi.fn();
        const into = { current: null as ChartContextValue | null };
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(
                        Chart.Root,
                        {
                            document: LINES,
                            data: createData(),
                            host: fakeHost(),
                        },
                        () => [
                            h(Capture, { into }),
                            h(Chart.Plot, { ref: plot }),
                            h(Chart.Legend, null, {
                                default: ({
                                    series,
                                }: {
                                    series: { id: string };
                                }) => [
                                    h(Chart.LegendItem, {
                                        seriesId: series.id,
                                        onClick: () =>
                                            onClick(
                                                into.current?.model
                                                    .get("chart-state")
                                                    .series.find(
                                                        (entry) =>
                                                            entry.id ===
                                                            series.id,
                                                    )?.hidden,
                                            ),
                                    }),
                                ],
                            }),
                        ],
                    ),
            }),
            { attachTo: document.body },
        );
        await nextTick();
        const element =
            plot.value && "$el" in plot.value ? plot.value.$el : plot.value;
        expect((element as Element).getAttribute("data-charts-part")).toBe(
            "plot",
        );
        (
            wrapper.element.querySelector(
                '[data-charts-part="legend-item"]',
            ) as HTMLElement
        ).click();
        // the part's toggle ran first: the app's listener sees the series hidden
        expect(onClick).toHaveBeenCalledWith(true);
    });
});

const INNER_ROWS = DEFAULT_ROWS.map((row) => ({ ...row, low: row.cost / 2 }));
const INNER_SERIES: readonly SeriesSpec[] = [
    { kind: "bar", x: "month", y: "cost", base: "low" },
    { kind: "line", x: "month", y: "revenue" },
    { kind: "scatter", x: "month", y: "rate" },
];

const partsOf = (container: Element, name: string) => [
    ...container.querySelectorAll(`[data-charts-part="${name}"]`),
];

/** The legend and the tooltip, as their defaults or composed from the inner parts. */
function inner(
    into: { current: ChartContextValue | null },
    format: ChartFormat | undefined,
    composed: boolean,
) {
    const legend = composed
        ? h(Chart.Legend, null, {
              default: ({ series }: { series: { id: string } }) => [
                  h(Chart.LegendItem, { seriesId: series.id }, () => [
                      h(Chart.LegendMarker),
                      h(Chart.LegendLabel),
                  ]),
              ],
          })
        : h(Chart.Legend);
    const tooltip = composed
        ? h(
              Chart.Tooltip,
              { scope: "axis" },
              {
                  default: (state: ChartTooltipState) => [
                      format ? h(Chart.TooltipTitle) : null,
                      ...state.points.map((point) =>
                          h(
                              Chart.TooltipItem,
                              { key: point.seriesId, point },
                              {
                                  default: ({
                                      values,
                                  }: ChartTooltipItemState) => [
                                      h(Chart.TooltipMarker),
                                      h(Chart.TooltipLabel),
                                      format ? h(Chart.TooltipValue) : null,
                                      ...(format
                                          ? values.fields.map((field) =>
                                                h(Chart.TooltipValue, {
                                                    key: field.field,
                                                    field: field.field,
                                                }),
                                            )
                                          : []),
                                  ],
                              },
                          ),
                      ),
                  ],
              },
          )
        : h(Chart.Tooltip, { scope: "axis" });
    return mount(
        () =>
            h(
                Chart.Root,
                {
                    rows: INNER_ROWS,
                    series: INNER_SERIES,
                    host: fakeHost(),
                    format,
                },
                () => [
                    h(Capture, { into }),
                    h(Chart.Plot, null, () => [h(Chart.Series)]),
                    legend,
                    tooltip,
                ],
            ),
        { attachTo: document.body },
    );
}

/** Hovers the second bar. */
async function hoverBar(into: { current: ChartContextValue | null }, at = 1) {
    const bar = into.current?.engine.get("view").series[0]?.bars[at];
    if (!bar) throw new Error("a bar");
    into.current?.engine.run("hover-at", {
        x: bar.x + bar.width / 2,
        y: bar.y + bar.height / 2,
    });
    await nextTick();
}

/** The legend's and the tooltip's markup while the pointer is on the second bar. */
async function markupOf(composed: boolean, format?: ChartFormat) {
    const into = { current: null as ChartContextValue | null };
    const wrapper = inner(into, format, composed);
    await nextTick();
    await hoverBar(into);
    const container = wrapper.element as HTMLElement;
    const html = ["legend", "tooltip"].map(
        (name) =>
            container.querySelector(`[data-charts-part="${name}"]`)?.outerHTML,
    );
    expectBare(container);
    const texts = textsOf(container);
    wrapper.unmount();
    return { html, texts };
}

describe("the legend's and the tooltip's inner parts (Epic #68, Issue #67)", () => {
    it("compose the default structure: the same DOM, with and without a format", async () => {
        for (const format of [undefined, intl]) {
            const own = await markupOf(true, format);
            const fallback = await markupOf(false, format);
            expect(own.html[0]).toContain("legend-marker");
            expect(own.html[1]).toContain("tooltip-item");
            expect(own.html).toEqual(fallback.html);
        }
    });

    it("render unstyled and write only the ids and Intl values (decision 179)", async () => {
        const { html, texts } = await markupOf(true, intl);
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

    it("take class, style, `as`, the #render slot and the app's text in their slots", async () => {
        const into = { current: null as ChartContextValue | null };
        const wrapper = mount(
            () =>
                h(
                    Chart.Root,
                    {
                        rows: INNER_ROWS,
                        series: INNER_SERIES,
                        host: fakeHost(),
                        format: intl,
                    },
                    () => [
                        h(Capture, { into }),
                        h(Chart.Plot, null, () => [h(Chart.Series)]),
                        h(Chart.Legend, null, {
                            default: ({
                                series,
                            }: {
                                series: { id: string };
                            }) => [
                                h(
                                    Chart.LegendItem,
                                    { seriesId: series.id },
                                    () => [
                                        h(Chart.LegendMarker, {
                                            class: "swatch",
                                        }),
                                        h(
                                            Chart.LegendLabel,
                                            { style: { opacity: 0.5 } },
                                            {
                                                default: (
                                                    state: ChartLegendItemState,
                                                ) => [
                                                    `${state.seriesId.toUpperCase()}`,
                                                ],
                                            },
                                        ),
                                    ],
                                ),
                            ],
                        }),
                        h(Chart.Tooltip, null, {
                            default: (state: ChartTooltipState) => [
                                h(
                                    Chart.TooltipTitle,
                                    { as: "section", class: "title" },
                                    {
                                        default: (title: ChartTooltipState) => [
                                            `Month ${title.scope}`,
                                        ],
                                    },
                                ),
                                h(
                                    Chart.TooltipItem,
                                    { point: state.target },
                                    {
                                        render: ({
                                            props,
                                            state: item,
                                            children,
                                        }: {
                                            props: Record<string, unknown>;
                                            state: ChartTooltipItemState;
                                            children: unknown;
                                        }) => [
                                            h(
                                                "p",
                                                {
                                                    ...props,
                                                    "data-own": item.kind,
                                                },
                                                [children as never],
                                            ),
                                        ],
                                        default: () => [
                                            h(Chart.TooltipMarker, {
                                                class: "marker",
                                            }),
                                            h(Chart.TooltipLabel, null, () => [
                                                "Cost",
                                            ]),
                                            h(Chart.TooltipValue, {
                                                class: "value",
                                            }),
                                            h(
                                                Chart.TooltipValue,
                                                { field: "base" },
                                                {
                                                    default: (
                                                        value: ChartTooltipValueState,
                                                    ) => [
                                                        `from ${value.value} (${value.field})`,
                                                    ],
                                                },
                                            ),
                                        ],
                                    },
                                ),
                            ],
                        }),
                    ],
                ),
            { attachTo: document.body },
        );
        await nextTick();
        const container = wrapper.element as HTMLElement;
        expect(
            partsOf(container, "legend-marker").map((marker) =>
                marker.getAttribute("class"),
            ),
        ).toEqual(["swatch", "swatch", "swatch"]);
        const label = partsOf(container, "legend-label")[0] as HTMLElement;
        expect(label.textContent).toBe("COST");
        expect(label.style.opacity).toBe("0.5");
        await hoverBar(into);
        const title = partsOf(container, "tooltip-title")[0];
        expect(title?.tagName).toBe("SECTION");
        expect(title?.getAttribute("class")).toBe("title");
        expect(title?.textContent).toBe("Month point");
        const item = partsOf(container, "tooltip-item")[0];
        expect(item?.tagName).toBe("P");
        expect(item?.getAttribute("data-own")).toBe("bar");
        expect(item?.hasAttribute("data-target")).toBe(true);
        expect(
            partsOf(container, "tooltip-marker")[0]?.getAttribute("class"),
        ).toBe("marker");
        expect(partsOf(container, "tooltip-label")[0]?.textContent).toBe(
            "Cost",
        );
        const [value, base] = partsOf(container, "tooltip-value");
        expect(value?.getAttribute("class")).toBe("value");
        expect(value?.textContent).toBe("950");
        expect(base?.getAttribute("data-field")).toBe("base");
        expect(base?.textContent).toBe("from 475 (base)");
        wrapper.unmount();
    });

    it("a value of a field the point does not have renders nothing", async () => {
        const into = { current: null as ChartContextValue | null };
        const wrapper = mount(
            () =>
                h(
                    Chart.Root,
                    {
                        rows: INNER_ROWS,
                        series: INNER_SERIES,
                        host: fakeHost(),
                    },
                    () => [
                        h(Capture, { into }),
                        h(Chart.Plot, null, () => [h(Chart.Series)]),
                        h(Chart.Tooltip, null, {
                            default: (state: ChartTooltipState) => [
                                h(
                                    Chart.TooltipItem,
                                    { point: state.target },
                                    () => [
                                        h(Chart.TooltipValue, {
                                            field: "size",
                                        }),
                                        h(Chart.TooltipValue, {
                                            field: "base",
                                        }),
                                        h(Chart.TooltipValue),
                                    ],
                                ),
                            ],
                        }),
                    ],
                ),
            { attachTo: document.body },
        );
        await nextTick();
        await hoverBar(into, 0);
        // no format: the values are empty, and the size is not there at all
        expect(
            partsOf(wrapper.element, "tooltip-value").map((value) => [
                value.getAttribute("data-field"),
                value.textContent,
            ]),
        ).toEqual([
            ["base", ""],
            [null, ""],
        ]);
        wrapper.unmount();
    });

    it("say where they belong when used outside it", () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        for (const [part, inside] of [
            [
                Chart.LegendMarker,
                "Chart.LegendMarker must be inside <Chart.LegendItem>",
            ],
            [
                Chart.LegendLabel,
                "Chart.LegendLabel must be inside <Chart.LegendItem>",
            ],
            [
                Chart.TooltipTitle,
                "Chart.TooltipTitle must be inside <Chart.Tooltip>",
            ],
            [
                Chart.TooltipItem,
                "Chart.TooltipItem must be inside <Chart.Tooltip>",
            ],
            [
                Chart.TooltipMarker,
                "Chart.TooltipMarker must be inside <Chart.TooltipItem>",
            ],
            [
                Chart.TooltipLabel,
                "Chart.TooltipLabel must be inside <Chart.TooltipItem>",
            ],
        ] as const) {
            expect(() =>
                mount(() =>
                    h(
                        Chart.Root,
                        {
                            rows: INNER_ROWS,
                            series: INNER_SERIES,
                            host: fakeHost(),
                        },
                        () => [h(part as never, { point: {} })],
                    ),
                ),
            ).toThrow(inside);
        }
        warn.mockRestore();
    });
});
