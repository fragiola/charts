// Every SVG-layer part's state as data-* and its geometry, in Vue (packages/react's
// tests/parts.test.tsx, marks.test.tsx and brush.test.tsx): axes and ticks, gridlines, crosshair,
// tooltip, bars, points, legend, empty state, brush and handles, marks and guides, typedChart.
import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { h, nextTick, type VNodeChild } from "vue";
import { createTestLayout } from "../../core/tests/fixtures/test-layout.ts";
import {
    Chart,
    type ChartContextValue,
    type ChartDocument,
    type ChartTickFormatter,
    createChartData,
    type Mark,
    type Tick,
    typedChart,
} from "../src/index.ts";
import {
    BARS,
    Capture,
    createData,
    fakeHost,
    LINES,
} from "./fixtures/chart.ts";

type Into = { current: ChartContextValue | null };

function chart(
    options: {
        document?: ChartDocument;
        data?: ReturnType<typeof createData>;
        into?: Into;
        plot?: () => VNodeChild[];
        outside?: () => VNodeChild[];
        root?: Record<string, unknown>;
    } = {},
) {
    return mount(
        () =>
            h(
                Chart.Root,
                {
                    document: options.document ?? LINES,
                    data: options.data ?? createData(),
                    host: fakeHost(),
                    insets: { start: 40, bottom: 20 },
                    ...options.root,
                },
                () => [
                    h(Chart.Plot, null, () => options.plot?.() ?? []),
                    ...(options.outside?.() ?? []),
                    options.into ? h(Capture, { into: options.into }) : null,
                ],
            ),
        { attachTo: document.body },
    );
}

const part = (container: Element, name: string) => [
    ...container.querySelectorAll(`[data-charts-part="${name}"]`),
];

const tick = ({ tick }: { tick: Tick }) => [
    h(Chart.AxisTick, { tick }, () => [
        h(Chart.AxisTickMark),
        h(Chart.AxisTickLabel, { lines: [String(tick.value)] }),
    ]),
];

describe("axes and ticks", () => {
    it("draws the axis' line on its edge, and bare ticks with a mark and no text without a format", async () => {
        const wrapper = chart({
            plot: () => [
                h(Chart.Axis, { axisId: "x" }),
                h(Chart.Axis, { axisId: "y" }),
            ],
        });
        await nextTick();
        const container = wrapper.element;
        const [x, y] = part(container, "axis");
        expect(x?.getAttribute("data-axis-id")).toBe("x");
        expect(x?.getAttribute("data-dimension")).toBe("x");
        expect(x?.getAttribute("data-edge")).toBe("bottom");
        expect(y?.getAttribute("data-edge")).toBe("start");
        const line = x?.querySelector('[data-charts-part="axis-line"]');
        expect(line?.getAttribute("y1")).toBe("380");
        expect(line?.getAttribute("x1")).toBe("40");
        expect(line?.getAttribute("x2")).toBe("1000");
        const ticks = x?.querySelectorAll('[data-charts-part="axis-tick"]');
        expect(ticks?.length).toBeGreaterThan(1);
        expect(ticks?.[0]?.getAttribute("transform")).toMatch(
            /^translate\([\d.]+ 380\)$/,
        );
        expect(part(container, "axis-tick-label")).toHaveLength(0);
        expect(container.textContent).toBe("");
    });

    it("labels the ticks with the formatter it is given, a band axis with its categories", async () => {
        const seen: unknown[] = [];
        const format: ChartTickFormatter = (axis, options) => {
            seen.push(options);
            return axis.ticks.map((entry) => ({
                lines: [
                    options.categories?.[entry.value] ?? String(entry.value),
                    "two",
                ],
            }));
        };
        const wrapper = chart({
            document: BARS,
            plot: () => [
                h(Chart.Axis, { axisId: "x" }, () => [
                    h(Chart.AxisTicks, { format }),
                ]),
            ],
        });
        await nextTick();
        const labels = part(wrapper.element, "axis-tick-label");
        expect(labels.map((label) => label.textContent)).toEqual([
            "jantwo",
            "febtwo",
            "martwo",
        ]);
        const lines = part(wrapper.element, "axis-tick-label-line");
        expect(lines).toHaveLength(6);
        expect(lines[1]?.getAttribute("dy")).toMatch(/em$/);
        expect(seen.at(-1)).toEqual({ categories: ["jan", "feb", "mar"] });
    });

    it("points marks and labels away from the plot on every edge, mirrored in rtl", async () => {
        const axes = () => [
            h(Chart.Axis, { axisId: "x" }, () => [
                h(Chart.AxisTicks, null, { default: tick }),
            ]),
            h(Chart.Axis, { axisId: "x", edge: "top" }, () => [
                h(Chart.AxisTicks, null, { default: tick }),
            ]),
            h(Chart.Axis, { axisId: "y" }, () => [
                h(Chart.AxisTicks, null, { default: tick }),
            ]),
            h(Chart.Axis, { axisId: "y", edge: "end" }, () => [
                h(Chart.AxisTicks, null, { default: tick }),
            ]),
        ];
        const read = (container: Element, edge: string) => {
            const axis = container.querySelector(`[data-edge="${edge}"]`);
            const mark = axis?.querySelector(
                '[data-charts-part="axis-tick-mark"]',
            );
            const label = axis?.querySelector(
                '[data-charts-part="axis-tick-label"]',
            );
            return [
                mark?.getAttribute("x2"),
                mark?.getAttribute("y2"),
                label?.getAttribute("x"),
                label?.getAttribute("y"),
                label?.getAttribute("text-anchor"),
                label?.getAttribute("dominant-baseline"),
            ];
        };
        const ltr = chart({ plot: axes });
        await nextTick();
        expect(read(ltr.element, "bottom")).toEqual([
            "0",
            "6",
            "0",
            "8",
            "middle",
            "hanging",
        ]);
        expect(read(ltr.element, "top")).toEqual([
            "0",
            "-6",
            "0",
            "-8",
            "middle",
            "auto",
        ]);
        expect(read(ltr.element, "start")).toEqual([
            "-6",
            "0",
            "-8",
            "0",
            "end",
            "middle",
        ]);
        expect(read(ltr.element, "end")).toEqual([
            "6",
            "0",
            "8",
            "0",
            "start",
            "middle",
        ]);
        ltr.unmount();
        const rtl = chart({ plot: axes, root: { dir: "rtl" } });
        await nextTick();
        expect(read(rtl.element, "start")).toEqual([
            "6",
            "0",
            "8",
            "0",
            "end",
            "middle",
        ]);
    });

    it("takes its offset and the mark's length from the app", async () => {
        const wrapper = chart({
            plot: () => [
                h(Chart.Axis, { axisId: "x" }, () => [
                    h(Chart.AxisTicks, null, {
                        default: ({ tick: entry }: { tick: Tick }) => [
                            h(Chart.AxisTick, { tick: entry }, () => [
                                h(Chart.AxisTickMark, { length: 10 }),
                                h(Chart.AxisTickLabel, { offset: 3 }, () => [
                                    "t",
                                ]),
                            ]),
                        ],
                    }),
                ]),
            ],
        });
        await nextTick();
        const [mark] = part(wrapper.element, "axis-tick-mark");
        const [label] = part(wrapper.element, "axis-tick-label");
        expect(mark?.getAttribute("y2")).toBe("10");
        expect(label?.getAttribute("y")).toBe("3");
        expect(label?.textContent).toBe("t");
    });

    it("draws a gridline across the plot at each tick, the group on no edge", async () => {
        const wrapper = chart({
            plot: () => [h(Chart.Gridlines, { axisId: "y" })],
        });
        await nextTick();
        const [group] = part(wrapper.element, "gridlines");
        expect(group?.getAttribute("data-axis-id")).toBe("y");
        expect(group?.hasAttribute("data-edge")).toBe(false);
        const lines = part(wrapper.element, "gridline");
        expect(lines.length).toBeGreaterThan(1);
        expect(lines[0]?.getAttribute("x1")).toBe("40");
        expect(lines[0]?.getAttribute("x2")).toBe("1000");
        expect(lines[0]?.getAttribute("data-dimension")).toBe("y");
    });
});

describe("the crosshair and the tooltip", () => {
    it("render only while the pointer is over the plot, on the point under it", async () => {
        const into: Into = { current: null };
        const wrapper = chart({
            into,
            plot: () => [h(Chart.Crosshair)],
            outside: () => [h(Chart.Tooltip, { offset: 0 })],
        });
        await nextTick();
        expect(part(wrapper.element, "crosshair")).toHaveLength(0);
        expect(part(wrapper.element, "tooltip")).toHaveLength(0);
        into.current?.engine.run("hover-at", { x: 500, y: 190 });
        await nextTick();
        const target = into.current?.engine.get("hover")?.target;
        const [crosshair] = part(wrapper.element, "crosshair");
        expect(crosshair?.getAttribute("pointer-events")).toBe("none");
        expect(crosshair?.getAttribute("data-scope")).toBe("point");
        expect(crosshair?.hasAttribute("data-targeted")).toBe(true);
        const [marker] = part(wrapper.element, "crosshair-marker");
        expect(marker?.getAttribute("cx")).toBe(String(target?.px));
        expect(marker?.getAttribute("r")).toBe("4");
        expect(part(wrapper.element, "crosshair-line")).toHaveLength(1);
        const [tooltip] = part(wrapper.element, "tooltip") as HTMLElement[];
        expect(tooltip?.style.transform).toBe(
            `translate(${Math.round(target?.px ?? 0)}px, ${Math.round(target?.py ?? 0)}px)`,
        );
        expect(tooltip?.style.pointerEvents).toBe("none");
        expect(tooltip?.getAttribute("data-side")).toBe("right");
        expect(tooltip?.getAttribute("data-series-id")).toBe(target?.seriesId);
        // no format: the series' id and no value
        expect(part(wrapper.element, "tooltip-label")[0]?.textContent).toBe(
            target?.seriesId,
        );
        expect(part(wrapper.element, "tooltip-value")).toHaveLength(0);
        into.current?.engine.run("clear-hover");
        await nextTick();
        expect(part(wrapper.element, "crosshair")).toHaveLength(0);
        expect(part(wrapper.element, "tooltip")).toHaveLength(0);
    });

    it("draws a line per axis, each with its axis' value in its state; the tooltip's slot gets its state", async () => {
        const into: Into = { current: null };
        const values: (number | undefined)[] = [];
        const wrapper = chart({
            into,
            plot: () => [
                h(
                    Chart.Crosshair,
                    { scope: "axis" },
                    {
                        default: (state: { points: readonly unknown[] }) => [
                            h(
                                Chart.CrosshairLine,
                                { axisId: "x" },
                                {
                                    render: ({
                                        props,
                                        state: line,
                                    }: {
                                        props: Record<string, unknown>;
                                        state: { value: number | undefined };
                                    }) => {
                                        values.push(line.value);
                                        return [h("line", props)];
                                    },
                                },
                            ),
                            h(Chart.CrosshairLine, { axisId: "y" }),
                            h(
                                "g",
                                { "data-charts-part": "count" },
                                String(state.points.length),
                            ),
                        ],
                    },
                ),
            ],
            outside: () => [
                h(
                    Chart.Tooltip,
                    { scope: "axis" },
                    {
                        default: (state: {
                            points: readonly { seriesId: string }[];
                        }) =>
                            state.points
                                .map((point) => point.seriesId)
                                .join(","),
                    },
                ),
            ],
        });
        await nextTick();
        into.current?.engine.run("hover-at", { x: 500, y: 190 });
        await nextTick();
        const lines = part(wrapper.element, "crosshair-line");
        expect(
            lines.map((line) => line.getAttribute("data-dimension")),
        ).toEqual(["x", "y"]);
        expect(lines[0]?.getAttribute("x1")).toBe(lines[0]?.getAttribute("x2"));
        expect(lines[1]?.getAttribute("y1")).toBe(lines[1]?.getAttribute("y2"));
        expect(values.at(-1)).toBeGreaterThan(0);
        expect(part(wrapper.element, "count")[0]?.textContent).toBe("2");
        expect(part(wrapper.element, "tooltip")[0]?.textContent).toBe("a,b");
    });
});

describe("bars, points and series", () => {
    it("draws grouped bars, marks the selected one, and every series part says its index", async () => {
        const into: Into = { current: null };
        const wrapper = chart({
            document: BARS,
            into,
            plot: () => [
                h(Chart.Series, null, { default: () => [h(Chart.Bars)] }),
            ],
        });
        await nextTick();
        const bars = part(wrapper.element, "bar");
        expect(bars).toHaveLength(6);
        expect(bars[0]?.getAttribute("data-series-index")).toBe("1");
        into.current?.model.run("selection.set", {
            points: [{ seriesId: "q", index: 1 }],
        });
        await nextTick();
        const selected = wrapper.element.querySelectorAll(
            '[data-charts-part="bar"][data-selected]',
        );
        expect(selected).toHaveLength(1);
        expect(selected[0]?.getAttribute("data-series-id")).toBe("q");
        expect(selected[0]?.getAttribute("data-index")).toBe("1");
    });

    it("draws a point per drawn data point, none for a missing value, none past `max`, a shape as a path", async () => {
        const SCATTER: ChartDocument = {
            ...LINES,
            series: [{ id: "s", kind: "scatter", xAxisId: "x", yAxisId: "y" }],
        };
        const scatter = () => {
            const data = createChartData();
            data.set("s", {
                x: new Float64Array([0, 1000, 2000]),
                y: new Float64Array([1, Number.NaN, 3]),
            });
            return data as ReturnType<typeof createData>;
        };
        const draw = (props: Record<string, unknown>) =>
            chart({
                document: SCATTER,
                data: scatter(),
                plot: () => [
                    h(Chart.Series, null, {
                        default: () => [h(Chart.Points, props)],
                    }),
                ],
            });
        const circles = draw({});
        await nextTick();
        const points = part(circles.element, "point");
        expect(points.map((point) => point.getAttribute("data-index"))).toEqual(
            ["0", "2"],
        );
        expect(points[0]?.tagName).toBe("circle");
        expect(points[0]?.getAttribute("r")).toBe("3");
        expect(points[0]?.hasAttribute("data-shape")).toBe(false);
        const squares = draw({ shape: "square" });
        await nextTick();
        const [square] = part(squares.element, "point");
        expect(square?.tagName).toBe("path");
        expect(square?.getAttribute("data-shape")).toBe("square");
        expect(square?.getAttribute("d")).toMatch(/^M/);
        const few = draw({ max: 1 });
        await nextTick();
        expect(part(few.element, "point")).toHaveLength(0);
    });

    it("draws the bare part of each kind with no slot, and only the kinds asked for", async () => {
        const wrapper = chart({
            plot: () => [h(Chart.Series, { kind: "bar" }), h(Chart.Series)],
        });
        await nextTick();
        const layers = part(wrapper.element, "series-layer");
        expect(layers[0]?.children).toHaveLength(0);
        expect(part(wrapper.element, "line")).toHaveLength(2);
    });
});

describe("the legend", () => {
    it("lists every series with a toggle; `reversed` lists the last first", async () => {
        const into: Into = { current: null };
        const wrapper = chart({
            into,
            outside: () => [h(Chart.Legend, { reversed: true })],
        });
        await nextTick();
        const [legend] = part(wrapper.element, "legend");
        expect(legend?.hasAttribute("data-reversed")).toBe(true);
        const items = part(wrapper.element, "legend-item") as HTMLElement[];
        expect(
            items.map((item) => item.getAttribute("data-series-id")),
        ).toEqual(["b", "a"]);
        expect(items[0]?.getAttribute("data-kind")).toBe("line");
        items[0]?.click();
        await nextTick();
        expect(into.current?.model.is("series-hidden", { seriesId: "b" })).toBe(
            true,
        );
        expect(items[0]?.hasAttribute("data-hidden")).toBe(true);
        expect(part(wrapper.element, "series")).toHaveLength(0);
    });
});

describe("Chart.Empty", () => {
    it("shows the app's slot over the plot while no series has a point", async () => {
        const data = createChartData();
        const wrapper = chart({
            data,
            outside: () => [h(Chart.Empty, null, () => ["No data"])],
        });
        await nextTick();
        const [empty] = part(wrapper.element, "empty") as HTMLElement[];
        expect(empty?.textContent).toBe("No data");
        expect(empty?.style.position).toBe("absolute");
        expect(empty?.style.left).toBe("40px");
        expect(empty?.style.width).toBe("960px");
        expect(empty?.style.height).toBe("380px");
        data.set("a", { x: Float64Array.of(0, 1), y: Float64Array.of(1, 2) });
        await nextTick();
        expect(part(wrapper.element, "empty")).toHaveLength(0);
    });
});

describe("the brush and its handles", () => {
    const handles = () => [
        h(Chart.Brush),
        h(Chart.BrushHandle, { edge: "start" }),
        h(Chart.BrushHandle, {
            edge: "end",
            size: 10,
            valueText: (state: { value: number }) => `to ${state.value}`,
        }),
    ];

    it("renders a handle on each end while there is a brush, as sliders", async () => {
        const into: Into = { current: null };
        const wrapper = chart({ into, plot: handles });
        await nextTick();
        expect(part(wrapper.element, "brush-handle")).toHaveLength(0);
        into.current?.model.run("brush.set", {
            ranges: [{ axisId: "x", range: [200_000, 400_000] }],
        });
        await nextTick();
        const [brush] = part(wrapper.element, "brush");
        const [start, end] = part(wrapper.element, "brush-handle");
        const number = (element: Element | undefined, name: string) =>
            Number(element?.getAttribute(name));
        expect(number(start, "x") + 4).toBeCloseTo(number(brush, "x"));
        expect(number(end, "x") + 5).toBeCloseTo(
            number(brush, "x") + number(brush, "width"),
        );
        expect(start?.getAttribute("data-edge")).toBe("start");
        expect(start?.getAttribute("role")).toBe("slider");
        expect(start?.getAttribute("tabindex")).toBe("0");
        expect(start?.getAttribute("aria-orientation")).toBe("horizontal");
        expect(start?.getAttribute("aria-valuenow")).toBe("200000");
        expect(end?.getAttribute("aria-valuenow")).toBe("400000");
        expect(end?.getAttribute("aria-valuetext")).toBe("to 400000");
        expect(start?.hasAttribute("aria-valuetext")).toBe(false);
        expect(start?.getAttribute("aria-valuemin")).toBe("0");
        expect(start?.getAttribute("aria-valuemax")).toBe("999000");
        expect(brush?.getAttribute("pointer-events")).toBe("all");
        expect(brush?.hasAttribute("tabindex")).toBe(false);
    });

    it("a handle's keys move its end and never reach the plot", async () => {
        const into: Into = { current: null };
        const wrapper = chart({ into, plot: handles });
        await nextTick();
        into.current?.model.run("brush.set", {
            ranges: [{ axisId: "x", range: [200_000, 400_000] }],
        });
        await nextTick();
        const end = part(wrapper.element, "brush-handle")[1] as Element;
        end.dispatchEvent(
            new KeyboardEvent("keydown", {
                key: "ArrowRight",
                bubbles: true,
                cancelable: true,
            }),
        );
        await nextTick();
        const range = into.current?.model.get("brush")?.ranges[0]?.range;
        expect(range?.[0]).toBe(200_000);
        expect(range?.[1]).toBeGreaterThan(400_000);
        expect(Number(end.getAttribute("aria-valuenow"))).toBe(range?.[1]);
        expect(into.current?.model.get("focused-point")).toBeNull();
    });

    it("with `focusable`, the body is a slider whose keys move it", async () => {
        const into: Into = { current: null };
        const wrapper = chart({
            into,
            plot: () => [
                h(Chart.Brush, {
                    focusable: true,
                    valueText: (state: {
                        view: {
                            ranges: readonly { range: readonly number[] }[];
                        };
                    }) => `${state.view.ranges[0]?.range[0]} on`,
                }),
            ],
        });
        await nextTick();
        into.current?.model.run("brush.set", {
            ranges: [{ axisId: "x", range: [200_000, 400_000] }],
        });
        await nextTick();
        const [brush] = part(wrapper.element, "brush");
        if (!brush) throw new Error("no brush");
        expect(brush.getAttribute("role")).toBe("slider");
        expect(brush.getAttribute("aria-valuemax")).toBe("799000");
        expect(brush.getAttribute("aria-valuetext")).toBe("200000 on");
        brush.dispatchEvent(
            new KeyboardEvent("keydown", {
                key: "End",
                bubbles: true,
                cancelable: true,
            }),
        );
        await nextTick();
        expect(into.current?.model.get("brush")?.ranges[0]?.range[1]).toBe(
            999_000,
        );
    });

    it("a handle's drag moves its end, and is a brushing gesture", async () => {
        const into: Into = { current: null };
        const wrapper = chart({ into, plot: handles });
        await nextTick();
        into.current?.model.run("brush.set", {
            ranges: [{ axisId: "x", range: [200_000, 400_000] }],
        });
        await nextTick();
        const start = part(wrapper.element, "brush-handle")[0] as Element;
        const press = (type: string, clientX: number) =>
            start.dispatchEvent(
                Object.assign(new Event(type, { bubbles: true }), {
                    button: 0,
                    pointerId: 1,
                    clientX,
                    clientY: 100,
                }),
            );
        press("pointerdown", 230);
        press("pointermove", 140);
        await nextTick();
        expect(wrapper.element.hasAttribute("data-brushing")).toBe(true);
        expect(start.hasAttribute("data-brushing")).toBe(true);
        press("pointerup", 140);
        await nextTick();
        expect(wrapper.element.hasAttribute("data-brushing")).toBe(false);
        expect(into.current?.model.get("brush")?.ranges[0]?.range[1]).toBe(
            400_000,
        );
        expect(into.current?.model.get("viewport")).toEqual({});
    });
});

describe("Chart.Marks and Chart.Guides", () => {
    const LAYOUT: ChartDocument = {
        version: 1,
        axes: [],
        series: [{ id: "share", kind: "layout" }],
    };
    function layoutData() {
        const data = createChartData();
        data.set("share", {
            x: Float64Array.of(0, 1, 2),
            y: Float64Array.of(1, 1, 2),
        });
        return data;
    }

    it("render the layout's marks and guides, with their state as data-*", async () => {
        const into: Into = { current: null };
        const seen: Mark[] = [];
        const wrapper = chart({
            document: LAYOUT,
            data: layoutData() as ReturnType<typeof createData>,
            into,
            root: { layout: createTestLayout() },
            plot: () => [
                h(Chart.Guides),
                h(Chart.Guides, {
                    kind: "baseline",
                    "data-testid": "baselines",
                }),
                h(Chart.Marks),
                h(
                    Chart.Marks,
                    { selected: true, "data-testid": "selected" },
                    {
                        default: ({ mark }: { mark: Mark }) => {
                            seen.push(mark);
                            return [h(Chart.Mark, { mark, class: "ring" })];
                        },
                    },
                ),
            ],
        });
        await nextTick();
        const marks = part(wrapper.element, "mark");
        expect(marks.length).toBeGreaterThan(0);
        expect(marks[0]?.getAttribute("d")).toMatch(/^M/);
        expect(marks[0]?.getAttribute("data-series-id")).toBe("share");
        expect(
            wrapper.element.querySelectorAll(
                '[data-testid="baselines"] [data-charts-part="guide"]',
            ),
        ).toHaveLength(1);
        expect(
            wrapper.element.querySelector('[data-kind="frame"]'),
        ).not.toBeNull();
        const layer = wrapper.element.querySelector('[data-testid="selected"]');
        expect(layer?.children).toHaveLength(0);
        into.current?.model.run("selection.set", {
            points: [{ seriesId: "share", index: 2 }],
        });
        into.current?.model.run("point.focus", { seriesId: "share", index: 0 });
        await nextTick();
        expect(layer?.children).toHaveLength(1);
        expect(layer?.firstElementChild?.getAttribute("class")).toBe("ring");
        expect(seen.at(-1)?.index).toBe(2);
        const mark = (index: number) =>
            wrapper.element.querySelector(
                `[data-charts-part="marks"]:not([data-testid]) [data-charts-part="mark"][data-index="${index}"]:not([data-part])`,
            );
        expect(mark(2)?.hasAttribute("data-selected")).toBe(true);
        expect(mark(0)?.hasAttribute("data-focused")).toBe(true);
        expect(wrapper.element.textContent).toBe("");
    });
});

describe("typedChart", () => {
    it("is the same namespace, typed", () => {
        type Types = { seriesId: "a" | "b"; axisId: "x" | "y" };
        const typed = typedChart<Types>();
        expect(typed.Root).toBe(Chart.Root);
        expect(typed.Axis).toBe(Chart.Axis);
        expect(Object.keys(typed).sort()).toEqual(Object.keys(Chart).sort());
    });
});
