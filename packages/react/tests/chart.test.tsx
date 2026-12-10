import { act, cleanup, fireEvent, render } from "@testing-library/react";
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { chartFormat } from "../src/format.ts";
import {
    Chart,
    type ChartContextValue,
    type ChartFormat,
    createChartModel,
    dataExtentOf,
    type SeriesSpec,
    type SeriesView,
    type Tick,
} from "../src/index.ts";
import {
    BARS,
    Capture,
    createData,
    fakeHost,
    LINES,
} from "./fixtures/chart.tsx";

afterEach(cleanup);

const line = () => <Chart.Line />;

function LineChart(props: {
    into?: { current: ChartContextValue | null };
    children?: React.ReactNode;
    data?: ReturnType<typeof createData>;
}) {
    return (
        <Chart.Root
            document={LINES}
            data={props.data ?? createData()}
            host={fakeHost()}
            insets={{ start: 40, bottom: 20 }}
        >
            <Chart.Plot>
                <Chart.Series>{line}</Chart.Series>
                {props.children}
            </Chart.Plot>
            {props.into ? <Capture into={props.into} /> : null}
        </Chart.Root>
    );
}

/** A chart whose plot takes the given callback ref. */
function RefPlot(props: {
    refCallback: (element: Element | null) => void;
    into: { current: ChartContextValue | null };
}) {
    // one data store for the chart's life: another one would be another chart
    const [data] = React.useState(createData);
    return (
        <Chart.Root document={LINES} data={data} host={fakeHost()}>
            <Chart.Plot ref={props.refCallback} />
            <Capture into={props.into} />
        </Chart.Root>
    );
}

describe("Chart.Root, Chart.Plot, Chart.Series", () => {
    it("draws each visible series as a path from the engine's view", () => {
        const { container } = render(<LineChart />);
        const root = container.querySelector('[data-charts-part="root"]');
        expect(root).not.toBeNull();
        const svg = container.querySelector('svg[data-charts-part="plot"]');
        expect(svg).not.toBeNull();
        const groups = container.querySelectorAll(
            'g[data-charts-part="series"]',
        );
        expect(
            [...groups].map((g) => g.getAttribute("data-series-id")),
        ).toEqual(["a", "b"]);
        // the series' place in the document, from 1: what a theme's tokens are keyed by
        expect(
            [...groups].map((g) => g.getAttribute("data-series-index")),
        ).toEqual(["1", "2"]);
        const paths = container.querySelectorAll(
            'path[data-charts-part="line"]',
        );
        expect(paths).toHaveLength(2);
        for (const path of paths) expect(path.getAttribute("d")).toMatch(/^M/);
    });

    it("clips the series to the plot", () => {
        const { container } = render(<LineChart />);
        const layer = container.querySelector(
            '[data-charts-part="series-layer"]',
        );
        const clip = container.querySelector('[data-charts-part="plot-clip"]');
        expect(layer?.getAttribute("clip-path")).toBe(`url(#${clip?.id})`);
        const rect = container.querySelector(
            '[data-charts-part="plot-clip-rect"]',
        );
        expect(rect?.getAttribute("x")).toBe("40");
        expect(rect?.getAttribute("width")).toBe("960");
        expect(rect?.getAttribute("height")).toBe("380");
    });

    it("writes only structural inline style, and touch-action on the plot", () => {
        const { container } = render(<LineChart />);
        const root = container.querySelector<HTMLElement>(
            '[data-charts-part="root"]',
        );
        const svg = container.querySelector<SVGElement>(
            '[data-charts-part="plot"]',
        );
        expect(root?.getAttribute("style")).toBe("position: relative;");
        expect(svg?.style.position).toBe("absolute");
        expect(svg?.style.touchAction).toBe("none");
    });

    it("re-renders the paths on a zoom, and marks the root and plot zoomed", () => {
        const into = { current: null as ChartContextValue | null };
        const { container } = render(<LineChart into={into} />);
        const before = container
            .querySelector('[data-charts-part="line"]')
            ?.getAttribute("d");
        act(() => {
            into.current?.model.run("viewport.zoom", {
                axisId: "x",
                domain: [100_000, 200_000],
            });
        });
        const after = container
            .querySelector('[data-charts-part="line"]')
            ?.getAttribute("d");
        expect(after).not.toBe(before);
        expect(
            container
                .querySelector('[data-charts-part="root"]')
                ?.hasAttribute("data-zoomed"),
        ).toBe(true);
        expect(
            container
                .querySelector('[data-charts-part="plot"]')
                ?.hasAttribute("data-zoomed"),
        ).toBe(true);
    });

    it("zooms on a wheel over the plot (the engine's gesture, committed on the host's frame)", () => {
        const frames: ((time: number) => void)[] = [];
        const host = {
            ...fakeHost(),
            requestFrame: (callback: (time: number) => void) =>
                frames.push(callback),
        };
        const into = { current: null as ChartContextValue | null };
        const { container } = render(
            <Chart.Root document={LINES} data={createData()} host={host}>
                <Chart.Plot />
                <Capture into={into} />
            </Chart.Root>,
        );
        const svg = container.querySelector(
            '[data-charts-part="plot"]',
        ) as Element;
        fireEvent.wheel(svg, { deltaY: -200, clientX: 500, clientY: 200 });
        act(() => {
            for (const frame of frames.splice(0)) frame(0);
        });
        expect(Object.keys(into.current?.model.get("viewport") ?? {})).toEqual([
            "x",
        ]);
    });
});

const bareTick = (tick: Tick) => (
    <Chart.AxisTick tick={tick}>
        <Chart.AxisTickMark />
        <Chart.AxisTickLabel />
    </Chart.AxisTick>
);

function Bare(props: { into?: { current: ChartContextValue | null } }) {
    return (
        <Chart.Root
            document={LINES}
            data={createData()}
            host={fakeHost()}
            insets={{ start: 40, bottom: 20 }}
        >
            {props.into ? <Capture into={props.into} /> : null}
            <Chart.Plot>
                <Chart.Gridlines axisId="y" />
                <Chart.Series>{line}</Chart.Series>
                <Chart.Axis axisId="x">
                    <Chart.AxisLine />
                </Chart.Axis>
                <Chart.Axis axisId="y">
                    <Chart.AxisLine />
                    <Chart.AxisTicks>{bareTick}</Chart.AxisTicks>
                </Chart.Axis>
                <Chart.Axis axisId="x" edge="top">
                    <Chart.AxisTicks />
                </Chart.Axis>
                <Chart.Crosshair scope="axis">
                    <Chart.CrosshairLine axisId="x" />
                    <Chart.CrosshairLine axisId="y" />
                    <Chart.CrosshairMarker />
                </Chart.Crosshair>
                <Chart.Brush />
                <Chart.BrushHandle edge="start" />
                <Chart.BrushHandle edge="end" />
            </Chart.Plot>
            <Chart.Tooltip scope="axis">{() => null}</Chart.Tooltip>
            <Chart.Empty />
            <Chart.Legend>
                {(series) => <Chart.LegendItem seriesId={series.id} />}
            </Chart.Legend>
        </Chart.Root>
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
/** What the parts with no children render, with or without a format. */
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
/** The inline style properties a part may write: structure, never look. */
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

/** A chart from rows with every part that draws default structure, and no children. */
function Defaults(props: {
    into: { current: ChartContextValue | null };
    format?: ChartFormat;
}) {
    return (
        <Chart.Root
            rows={DEFAULT_ROWS}
            series={DEFAULT_SERIES}
            host={fakeHost()}
            format={props.format}
        >
            <Capture into={props.into} />
            <Chart.Plot>
                <Chart.Series />
                <Chart.Axis axisId="x" />
                <Chart.Axis axisId="y" />
            </Chart.Plot>
            <Chart.Legend />
            <Chart.Tooltip scope="axis" />
        </Chart.Root>
    );
}

/** Every element is a marked part with no class, no name and no cosmetic inline style. */
function expectBare(container: Element) {
    const elements = [...container.querySelectorAll("*")];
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
}

/** Every text an element writes itself: its part, and the series its element belongs to. */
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
    it("marks every element it renders with data-charts-part, and renders no text or name", () => {
        const into = { current: null as ChartContextValue | null };
        const { container } = render(<Bare into={into} />);
        // a brush and a hover, so their parts render too
        act(() => {
            into.current?.model.run("brush.set", {
                ranges: [{ axisId: "x", range: [200_000, 400_000] }],
            });
            into.current?.engine.run("hover-at", { x: 500, y: 190 });
        });
        for (const part of [
            "axis-line",
            "axis-tick",
            "axis-tick-mark",
            "axis-tick-label",
            "brush",
            "brush-handle",
            "crosshair-line",
            "crosshair-marker",
            "tooltip",
            "legend-item",
            "gridline",
            "line",
        ]) {
            expect(
                container.querySelector(`[data-charts-part="${part}"]`),
                part,
            ).not.toBeNull();
        }
        const elements = [...container.querySelectorAll("*")];
        expect(elements.length).toBeGreaterThan(10);
        expect(container.querySelectorAll("[class]")).toHaveLength(0);
        expect(
            elements.filter(
                (element) => !element.hasAttribute("data-charts-part"),
            ),
        ).toEqual([]);
        expect(container.textContent).toBe("");
        expect(
            container.querySelectorAll(
                "[aria-label], [aria-labelledby], [title]",
            ),
        ).toHaveLength(0);
    });

    it("the default structure keeps it: marked, unstyled, and its only text is the series' ids", () => {
        const into = { current: null as ChartContextValue | null };
        const { container } = render(<Defaults into={into} />);
        act(() => {
            into.current?.engine.run("hover-at", { x: 400, y: 200 });
        });
        for (const part of DEFAULT_PARTS) {
            expect(
                container.querySelector(`[data-charts-part="${part}"]`),
                part,
            ).not.toBeNull();
        }
        expectBare(container);
        // no format: structure and the app's own strings, no value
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

    it("with a format, the default structure adds only Intl values and categories, each in its part", () => {
        const into = { current: null as ChartContextValue | null };
        const { container } = render(
            <Defaults into={into} format={chartFormat({ locale: "en-US" })} />,
        );
        act(() => {
            into.current?.engine.run("hover-at", { x: 400, y: 200 });
        });
        for (const part of [
            ...DEFAULT_PARTS,
            "axis-tick-label",
            "tooltip-title",
            "tooltip-value",
        ]) {
            expect(
                container.querySelector(`[data-charts-part="${part}"]`),
                part,
            ).not.toBeNull();
        }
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
            // a value is written only in a value part: a category of the rows, or a number
            // exactly as `Intl` writes it in the format's locale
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

    it("writes booleans as present or absent data attributes", () => {
        const { container } = render(<Bare />);
        const item = container.querySelector(
            '[data-charts-part="legend-item"]',
        );
        expect(item?.hasAttribute("data-hidden")).toBe(false);
        expect(item?.getAttribute("aria-pressed")).toBe("true");
        expect(item?.getAttribute("data-series-index")).toBe("1");
        fireEvent.click(item as Element);
        expect(item?.getAttribute("data-hidden")).toBe("");
        expect(item?.getAttribute("aria-pressed")).toBe("false");
    });

    it("takes className and style as values or functions of the state; structural style wins", () => {
        const { container } = render(
            <Chart.Root
                document={LINES}
                data={createData()}
                host={fakeHost()}
                className="chart"
                style={{ position: "static", color: "red" }}
            >
                <Chart.Plot
                    className={(state) => (state.zoomed ? "zoomed" : "full")}
                >
                    <Chart.Series
                        itemClassName={(state) => `series-${state.seriesId}`}
                    >
                        {() => (
                            <Chart.Line
                                className={(state) => `line-${state.kind}`}
                                style={() => ({ opacity: 0.5 })}
                            />
                        )}
                    </Chart.Series>
                </Chart.Plot>
            </Chart.Root>,
        );
        const root = container.querySelector<HTMLElement>(
            '[data-charts-part="root"]',
        );
        expect(root?.className).toBe("chart");
        expect(root?.style.position).toBe("relative");
        expect(root?.style.color).toBe("red");
        expect(
            container
                .querySelector('[data-charts-part="plot"]')
                ?.getAttribute("class"),
        ).toBe("full");
        expect(
            container
                .querySelector('[data-series-id="b"]')
                ?.getAttribute("class"),
        ).toBe("series-b");
        const path = container.querySelector<SVGPathElement>(
            '[data-charts-part="line"]',
        );
        expect(path?.getAttribute("class")).toBe("line-line");
        expect(path?.style.opacity).toBe("0.5");
    });

    it("replaces an element with `render` (an element or a function), keeping its props", () => {
        const { container } = render(
            <Chart.Root
                document={LINES}
                data={createData()}
                host={fakeHost()}
                render={<section id="mine" />}
            >
                <Chart.Plot>
                    <Chart.Series>
                        {() => (
                            <Chart.Line
                                render={(props, state) => (
                                    <path
                                        {...props}
                                        data-dashed={
                                            state.seriesId === "b"
                                                ? ""
                                                : undefined
                                        }
                                    />
                                )}
                            />
                        )}
                    </Chart.Series>
                </Chart.Plot>
            </Chart.Root>,
        );
        const root = container.querySelector('[data-charts-part="root"]');
        expect(root?.tagName).toBe("SECTION");
        expect(root?.id).toBe("mine");
        const dashed = container.querySelectorAll(
            '[data-charts-part="line"][data-dashed]',
        );
        expect(dashed).toHaveLength(1);
        expect(dashed[0]?.getAttribute("data-series-id")).toBe("b");
    });

    it("forwards refs and composes handlers, internal first", () => {
        const ref = React.createRef<SVGSVGElement>();
        const onClick = vi.fn();
        const { container } = render(
            <Chart.Root document={LINES} data={createData()} host={fakeHost()}>
                <Chart.Plot ref={ref} />
                <Chart.Legend>
                    {(series) => (
                        <Chart.LegendItem
                            seriesId={series.id}
                            onClick={onClick}
                        />
                    )}
                </Chart.Legend>
            </Chart.Root>,
        );
        expect(ref.current?.getAttribute("data-charts-part")).toBe("plot");
        fireEvent.click(
            container.querySelector(
                '[data-charts-part="legend-item"]',
            ) as Element,
        );
        expect(onClick).toHaveBeenCalledTimes(1);
        expect(
            container.querySelectorAll(
                '[data-charts-part="line"], [data-charts-part="series"]',
            ),
        ).toHaveLength(0);
    });
    it("swaps a consumer's callback ref on a mounted part without re-attaching the engine", () => {
        const first = vi.fn();
        const second = vi.fn();
        const into = { current: null as ChartContextValue | null };
        const { rerender, unmount } = render(
            <RefPlot refCallback={first} into={into} />,
        );
        const plot = first.mock.calls[0]?.[0] as Element;
        expect(plot.getAttribute("data-charts-part")).toBe("plot");
        const adapter = into.current?.engine.adapter;
        if (!adapter) throw new Error("no engine");
        const attach = vi.spyOn(adapter, "attach");
        rerender(<RefPlot refCallback={second} into={into} />);
        // the old ref is detached, the new one gets the same element; the engine stays attached
        expect(first).toHaveBeenLastCalledWith(null);
        expect(second).toHaveBeenCalledWith(plot);
        expect(attach).not.toHaveBeenCalled();
        unmount();
        expect(second).toHaveBeenLastCalledWith(null);
    });
});

describe("render counts", () => {
    it("a pointer move re-renders the crosshair and the tooltip only", () => {
        const counts = { line: 0, tick: 0, tooltip: 0, crosshair: 0 };
        const lineRender = (series: SeriesView) => {
            counts.line++;
            return <Chart.Line series={series} />;
        };
        const tickRender = (tick: { value: number; position: number }) => {
            counts.tick++;
            return <Chart.AxisTick tick={tick} />;
        };
        const into = { current: null as ChartContextValue | null };
        render(
            <Chart.Root
                document={LINES}
                data={createData()}
                host={fakeHost()}
                insets={{ start: 40, bottom: 20 }}
            >
                <Chart.Plot>
                    <Chart.Series>{lineRender}</Chart.Series>
                    <Chart.Axis axisId="x">
                        <Chart.AxisTicks>{tickRender}</Chart.AxisTicks>
                    </Chart.Axis>
                    <Chart.Crosshair>
                        {() => {
                            counts.crosshair++;
                            return <Chart.CrosshairLine />;
                        }}
                    </Chart.Crosshair>
                </Chart.Plot>
                <Chart.Tooltip>
                    {(target) => {
                        counts.tooltip++;
                        return <span>{target.seriesId}</span>;
                    }}
                </Chart.Tooltip>
                <Capture into={into} />
            </Chart.Root>,
        );
        const settled = { ...counts };
        act(() => {
            into.current?.engine.run("hover-at", { x: 300, y: 200 });
        });
        act(() => {
            into.current?.engine.run("hover-at", { x: 500, y: 150 });
        });
        expect(counts.line).toBe(settled.line);
        expect(counts.tick).toBe(settled.tick);
        expect(counts.crosshair).toBe(settled.crosshair + 2);
        expect(counts.tooltip).toBe(settled.tooltip + 2);
    });

    it("a zoom re-renders the series whose geometry changed", () => {
        let lines = 0;
        const lineRender = (series: SeriesView) => {
            lines++;
            return <Chart.Line series={series} />;
        };
        const into = { current: null as ChartContextValue | null };
        render(
            <Chart.Root document={LINES} data={createData()} host={fakeHost()}>
                <Chart.Plot>
                    <Chart.Series>{lineRender}</Chart.Series>
                </Chart.Plot>
                <Capture into={into} />
            </Chart.Root>,
        );
        const settled = lines;
        act(() => {
            into.current?.model.run("viewport.zoom", {
                axisId: "x",
                domain: [0, 500_000],
            });
        });
        expect(lines).toBe(settled + 2);
        act(() => {
            into.current?.model.run("selection.set", { points: [] });
        });
        expect(lines).toBe(settled + 2);
    });
});

describe("the other parts", () => {
    it("shows the tooltip and the crosshair on the point under the pointer", () => {
        const into = { current: null as ChartContextValue | null };
        const { container } = render(
            <LineChart into={into}>
                <Chart.Crosshair />
            </LineChart>,
        );
        expect(
            container.querySelector('[data-charts-part="crosshair"]'),
        ).toBeNull();
        act(() => {
            into.current?.engine.run("hover-at", { x: 500, y: 190 });
        });
        const marker = container.querySelector(
            '[data-charts-part="crosshair-marker"]',
        );
        expect(marker).not.toBeNull();
        const target = into.current?.engine.get("hover")?.target;
        expect(marker?.getAttribute("cx")).toBe(String(target?.px));
        act(() => {
            into.current?.engine.run("clear-hover");
        });
        expect(
            container.querySelector('[data-charts-part="crosshair"]'),
        ).toBeNull();
    });

    it("places the tooltip with a structural transform and gives it the target", () => {
        const into = { current: null as ChartContextValue | null };
        const { container } = render(
            <Chart.Root document={LINES} data={createData()} host={fakeHost()}>
                <Chart.Plot />
                <Chart.Tooltip
                    offset={0}
                    className={(state) => `side-${state.side}`}
                >
                    {(target) => <span>{target.seriesId}</span>}
                </Chart.Tooltip>
                <Capture into={into} />
            </Chart.Root>,
        );
        act(() => {
            into.current?.engine.run("hover-at", { x: 900, y: 200 });
        });
        const tooltip = container.querySelector<HTMLElement>(
            '[data-charts-part="tooltip"]',
        );
        const target = into.current?.engine.get("hover")?.target;
        // jsdom gives the tooltip no size: its corner is on the point, rounded to a pixel
        expect(tooltip?.style.transform).toBe(
            `translate(${Math.round(target?.px ?? 0)}px, ${Math.round(target?.py ?? 0)}px)`,
        );
        expect(tooltip?.style.pointerEvents).toBe("none");
        expect(tooltip?.className).toBe("side-right");
        expect(tooltip?.getAttribute("data-side")).toBe("right");
        expect(tooltip?.textContent).toBe(target?.seriesId);
    });

    it("draws grouped bars, and marks the selected one", () => {
        const into = { current: null as ChartContextValue | null };
        const { container } = render(
            <Chart.Root document={BARS} data={createData()} host={fakeHost()}>
                <Chart.Plot>
                    <Chart.Series>{() => <Chart.Bars />}</Chart.Series>
                </Chart.Plot>
                <Capture into={into} />
            </Chart.Root>,
        );
        const bars = container.querySelectorAll('rect[data-charts-part="bar"]');
        expect(bars).toHaveLength(6);
        act(() => {
            into.current?.model.run("selection.set", {
                points: [{ seriesId: "q", index: 2 }],
            });
        });
        const selected = container.querySelectorAll("[data-selected]");
        expect(
            [...selected].map((element) =>
                element.getAttribute("data-charts-part"),
            ),
        ).toEqual(["series", "bar"]);
    });

    it("places axis ticks on the plot's edge, mirrored in rtl", () => {
        const { container, rerender } = render(
            <Chart.Root
                document={LINES}
                data={createData()}
                host={fakeHost()}
                insets={{ start: 40, bottom: 20 }}
            >
                <Chart.Plot>
                    <Chart.Axis axisId="y">
                        <Chart.AxisTicks>{bareTick}</Chart.AxisTicks>
                    </Chart.Axis>
                </Chart.Plot>
            </Chart.Root>,
        );
        const first = () =>
            container
                .querySelector('[data-charts-part="axis-tick"]')
                ?.getAttribute("transform");
        expect(first()).toMatch(/^translate\(40 /);
        rerender(
            <Chart.Root
                document={LINES}
                data={createData()}
                host={fakeHost()}
                insets={{ start: 40, bottom: 20 }}
                dir="rtl"
            >
                <Chart.Plot>
                    <Chart.Axis axisId="y">
                        <Chart.AxisTicks>{bareTick}</Chart.AxisTicks>
                    </Chart.Axis>
                </Chart.Plot>
            </Chart.Root>,
        );
        expect(first()).toMatch(/^translate\(960 /);
    });

    it("reports commits and applies a controlled viewport", () => {
        const onViewportChange = vi.fn();
        const onSelectionChange = vi.fn();
        const into = { current: null as ChartContextValue | null };
        const data = createData();
        const { rerender } = render(
            <Chart.Root
                document={LINES}
                data={data}
                host={fakeHost()}
                viewport={{ x: [0, 100_000] }}
                onViewportChange={onViewportChange}
                onSelectionChange={onSelectionChange}
            >
                <Chart.Plot />
                <Capture into={into} />
            </Chart.Root>,
        );
        expect(into.current?.model.get("viewport")).toEqual({
            x: [0, 100_000],
        });
        rerender(
            <Chart.Root
                document={LINES}
                data={data}
                host={fakeHost()}
                viewport={{}}
                onViewportChange={onViewportChange}
                onSelectionChange={onSelectionChange}
            >
                <Chart.Plot />
                <Capture into={into} />
            </Chart.Root>,
        );
        expect(into.current?.model.get("viewport")).toEqual({});
        expect(onViewportChange).toHaveBeenLastCalledWith(
            {},
            expect.objectContaining({ command: "viewport.reset" }),
        );
        act(() => {
            into.current?.model.run("selection.set", {
                points: [{ seriesId: "a", index: 3 }],
            });
        });
        expect(onSelectionChange).toHaveBeenCalledWith(
            [{ seriesId: "a", index: 3 }],
            expect.anything(),
        );
    });

    it("draws a point per drawn data point, none while downsampled", () => {
        const into = { current: null as ChartContextValue | null };
        const data = createData();
        // 8 000 points on a 1 000 px plot: downsampled
        const x = new Float64Array(8000).map((_, i) => i * 125);
        data.set("a", { x, y: new Float64Array(8000).map((_, i) => i % 10) });
        const { container } = render(
            <Chart.Root document={LINES} data={data} host={fakeHost()}>
                <Chart.Plot>
                    <Chart.Series kind="line">
                        {() => <Chart.Points />}
                    </Chart.Series>
                </Chart.Plot>
                <Capture into={into} />
            </Chart.Root>,
        );
        const pointsOf = (id: string) =>
            container.querySelectorAll(
                `circle[data-charts-part="point"][data-series-id="${id}"]`,
            );
        expect(pointsOf("a")).toHaveLength(0);
        // b: 1 000 points, not downsampled: one circle each
        expect(pointsOf("b")).toHaveLength(1000);
        act(() => {
            into.current?.model.run("viewport.zoom", {
                axisId: "x",
                domain: [10_000, 12_000],
            });
        });
        const a = [...pointsOf("a")];
        expect(a.length).toBeGreaterThan(5);
        expect(a.length).toBeLessThan(25);
        const first = a[0] as Element;
        const index = Number(first.getAttribute("data-index"));
        expect(index * 125).toBeLessThanOrEqual(10_000);
        act(() => {
            into.current?.model.run("selection.set", {
                points: [{ seriesId: "a", index: index + 1 }],
            });
        });
        expect(a[1]?.hasAttribute("data-selected")).toBe(true);
        expect(first.hasAttribute("data-selected")).toBe(false);
    });

    it("applies controlled hidden series and selection, and reports their changes", () => {
        const onHiddenSeriesChange = vi.fn();
        const into = { current: null as ChartContextValue | null };
        const data = createData();
        const chart = (
            hiddenSeries: readonly string[],
            selection: { seriesId: string; index: number }[],
        ) => (
            <Chart.Root
                document={LINES}
                data={data}
                host={fakeHost()}
                hiddenSeries={hiddenSeries}
                selection={selection}
                onHiddenSeriesChange={onHiddenSeriesChange}
            >
                <Chart.Plot>
                    <Chart.Series>{line}</Chart.Series>
                </Chart.Plot>
                <Capture into={into} />
            </Chart.Root>
        );
        const { container, rerender } = render(
            chart(["b"], [{ seriesId: "a", index: 2 }]),
        );
        expect(
            container.querySelectorAll('[data-charts-part="series"]'),
        ).toHaveLength(1);
        expect(into.current?.model.get("selection")).toEqual([
            { seriesId: "a", index: 2 },
        ]);
        // the first value is applied before any commit listener: no change to report
        expect(onHiddenSeriesChange).not.toHaveBeenCalled();
        // hiding a series moves no index: the one left keeps its tokens
        rerender(chart(["a"], []));
        expect(
            container
                .querySelector('[data-charts-part="series"]')
                ?.getAttribute("data-series-index"),
        ).toBe("2");
        rerender(chart(["b"], [{ seriesId: "a", index: 2 }]));
        onHiddenSeriesChange.mockClear();
        rerender(chart([], []));
        expect(
            container.querySelectorAll('[data-charts-part="series"]'),
        ).toHaveLength(2);
        expect(into.current?.model.get("selection")).toEqual([]);
        expect(onHiddenSeriesChange).toHaveBeenLastCalledWith(
            [],
            expect.anything(),
        );
    });

    it("holds no model or data subscription after unmount, StrictMode included", () => {
        const live = { model: 0, data: 0 };
        const counted = <T extends (listener: never) => () => void>(
            subscribe: T,
            key: "model" | "data",
        ) =>
            ((listener: never) => {
                live[key]++;
                const stop = subscribe(listener);
                return () => {
                    live[key]--;
                    stop();
                };
            }) as T;
        const source = createData();
        const data = {
            ...source,
            subscribe: counted(source.subscribe, "data"),
        };
        const base = createChartModel(LINES, {
            extentOf: dataExtentOf(source),
        });
        const model = { ...base, subscribe: counted(base.subscribe, "model") };
        const { unmount } = render(
            <React.StrictMode>
                <Chart.Root model={model} data={data} host={fakeHost()}>
                    <Chart.Plot>
                        <Chart.Series>{line}</Chart.Series>
                        <Chart.Crosshair />
                    </Chart.Plot>
                    <Chart.Legend>
                        {(series) => <Chart.LegendItem seriesId={series.id} />}
                    </Chart.Legend>
                </Chart.Root>
            </React.StrictMode>,
        );
        expect(live.model).toBeGreaterThan(0);
        expect(live.data).toBeGreaterThan(0);
        unmount();
        expect(live).toEqual({ model: 0, data: 0 });
    });
});

const INNER_ROWS = DEFAULT_ROWS.map((row) => ({ ...row, low: row.cost / 2 }));
const INNER_SERIES: readonly SeriesSpec[] = [
    { kind: "bar", x: "month", y: "cost", base: "low" },
    { kind: "line", x: "month", y: "revenue" },
    { kind: "scatter", x: "month", y: "rate" },
];

/** The legend and the tooltip, as their defaults or composed from the inner parts. */
function Inner(props: {
    into: { current: ChartContextValue | null };
    format?: ChartFormat;
    composed?: boolean;
}) {
    const composed = props.composed === true;
    return (
        <Chart.Root
            rows={INNER_ROWS}
            series={INNER_SERIES}
            host={fakeHost()}
            format={props.format}
        >
            <Capture into={props.into} />
            <Chart.Plot>
                <Chart.Series />
            </Chart.Plot>
            {composed ? (
                <Chart.Legend>
                    {(series) => (
                        <Chart.LegendItem seriesId={series.id}>
                            <Chart.LegendMarker />
                            <Chart.LegendLabel />
                        </Chart.LegendItem>
                    )}
                </Chart.Legend>
            ) : (
                <Chart.Legend />
            )}
            {composed ? (
                <Chart.Tooltip scope="axis">
                    {(_target, state) => (
                        <>
                            {props.format ? <Chart.TooltipTitle /> : null}
                            {state.points.map((point) => (
                                <Chart.TooltipItem
                                    key={point.seriesId}
                                    point={point}
                                >
                                    <Chart.TooltipMarker />
                                    <Chart.TooltipLabel />
                                    {props.format ? (
                                        <>
                                            <Chart.TooltipValue />
                                            <Chart.TooltipValue field="base" />
                                            <Chart.TooltipValue field="size" />
                                            <Chart.TooltipValue field="value" />
                                        </>
                                    ) : null}
                                </Chart.TooltipItem>
                            ))}
                        </>
                    )}
                </Chart.Tooltip>
            ) : (
                <Chart.Tooltip scope="axis" />
            )}
        </Chart.Root>
    );
}

describe("the legend's and the tooltip's inner parts (Epic #68, Issue #67)", () => {
    /** The legend's and the tooltip's markup while the pointer is on the second bar. */
    function markupOf(composed: boolean, format?: ChartFormat) {
        const into = { current: null as ChartContextValue | null };
        const { container, unmount } = render(
            <Inner into={into} format={format} composed={composed} />,
        );
        const bar = into.current?.engine.get("view").series[0]?.bars[1];
        if (!bar) throw new Error("a bar");
        act(() => {
            into.current?.engine.run("hover-at", {
                x: bar.x + bar.width / 2,
                y: bar.y + bar.height / 2,
            });
        });
        const html = ["legend", "tooltip"].map(
            (name) =>
                container.querySelector(`[data-charts-part="${name}"]`)
                    ?.outerHTML,
        );
        expectBare(container);
        const texts = textsOf(container);
        unmount();
        return { html, texts };
    }

    it("compose the default structure: the same DOM, with and without a format", () => {
        for (const format of [undefined, chartFormat({ locale: "en-US" })]) {
            const own = markupOf(true, format);
            const fallback = markupOf(false, format);
            expect(own.html[0]).toContain("legend-marker");
            expect(own.html[1]).toContain("tooltip-item");
            expect(own.html).toEqual(fallback.html);
        }
    });

    it("render unstyled and write only the ids and Intl values (decision 179)", () => {
        const format = chartFormat({ locale: "en-US" });
        const { html, texts } = markupOf(true, format);
        // the bar's base is a second value with data-field; no point has a size or a ranked value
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

    it("take className, style and render as functions of their state, and the app's text", () => {
        const into = { current: null as ChartContextValue | null };
        const { container } = render(
            <Chart.Root
                rows={INNER_ROWS}
                series={INNER_SERIES}
                host={fakeHost()}
                format={chartFormat({ locale: "en-US" })}
            >
                <Capture into={into} />
                <Chart.Plot>
                    <Chart.Series />
                </Chart.Plot>
                <Chart.Legend>
                    {(series) => (
                        <Chart.LegendItem seriesId={series.id}>
                            <Chart.LegendMarker
                                className={(state) =>
                                    `swatch-${state.seriesIndex}`
                                }
                            />
                            <Chart.LegendLabel
                                style={(state) => ({
                                    opacity: state.hidden ? 0.5 : 1,
                                })}
                            >
                                {series.id.toUpperCase()}
                            </Chart.LegendLabel>
                        </Chart.LegendItem>
                    )}
                </Chart.Legend>
                <Chart.Tooltip>
                    {(target) => (
                        <>
                            <Chart.TooltipTitle
                                render={<section />}
                                className={(state) => `title-${state.scope}`}
                            >
                                Month
                            </Chart.TooltipTitle>
                            <Chart.TooltipItem
                                point={target}
                                render={(props, state) => (
                                    <p {...props} data-own={state.kind} />
                                )}
                            >
                                <Chart.TooltipMarker
                                    className={(state) =>
                                        `marker-${state.kind}`
                                    }
                                />
                                <Chart.TooltipLabel>Cost</Chart.TooltipLabel>
                                <Chart.TooltipValue
                                    className={(state) =>
                                        `value-${state.value}-${state.axisId}`
                                    }
                                />
                                <Chart.TooltipValue
                                    field="base"
                                    className={(state) =>
                                        `field-${state.field}`
                                    }
                                >
                                    from {target.fields?.base}
                                </Chart.TooltipValue>
                            </Chart.TooltipItem>
                        </>
                    )}
                </Chart.Tooltip>
            </Chart.Root>,
        );
        const markers = part(container, "legend-marker");
        expect(markers.map((marker) => marker.getAttribute("class"))).toEqual([
            "swatch-1",
            "swatch-2",
            "swatch-3",
        ]);
        expect(part(container, "legend-label")[0]?.textContent).toBe("COST");
        const bar = into.current?.engine.get("view").series[0]?.bars[1];
        if (!bar) throw new Error("a bar");
        act(() => {
            into.current?.engine.run("hover-at", {
                x: bar.x + bar.width / 2,
                y: bar.y + bar.height / 2,
            });
        });
        const title = part(container, "tooltip-title")[0];
        expect(title?.tagName).toBe("SECTION");
        expect(title?.getAttribute("class")).toBe("title-point");
        expect(title?.textContent).toBe("Month");
        const item = part(container, "tooltip-item")[0];
        expect(item?.tagName).toBe("P");
        expect(item?.getAttribute("data-own")).toBe("bar");
        expect(item?.hasAttribute("data-target")).toBe(true);
        expect(
            part(container, "tooltip-marker")[0]?.getAttribute("class"),
        ).toBe("marker-bar");
        expect(part(container, "tooltip-label")[0]?.textContent).toBe("Cost");
        const [value, base] = part(container, "tooltip-value");
        expect(value?.getAttribute("class")).toBe(`value-950-y`);
        expect(value?.textContent).toBe("950");
        expect(base?.getAttribute("class")).toBe("field-base");
        expect(base?.getAttribute("data-field")).toBe("base");
        expect(base?.textContent).toBe("from 475");
    });

    it("a value of a field the point does not have renders nothing", () => {
        const into = { current: null as ChartContextValue | null };
        const { container } = render(
            <Chart.Root
                rows={INNER_ROWS}
                series={INNER_SERIES}
                host={fakeHost()}
            >
                <Capture into={into} />
                <Chart.Plot>
                    <Chart.Series />
                </Chart.Plot>
                <Chart.Tooltip>
                    {(target) => (
                        <Chart.TooltipItem point={target}>
                            <Chart.TooltipValue field="size" />
                            <Chart.TooltipValue field="base" />
                            <Chart.TooltipValue />
                        </Chart.TooltipItem>
                    )}
                </Chart.Tooltip>
            </Chart.Root>,
        );
        const bar = into.current?.engine.get("view").series[0]?.bars[0];
        if (!bar) throw new Error("a bar");
        act(() => {
            into.current?.engine.run("hover-at", {
                x: bar.x + bar.width / 2,
                y: bar.y + bar.height / 2,
            });
        });
        // no format: the values are empty, and the size is not there at all
        expect(
            part(container, "tooltip-value").map((value) => [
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
        const host = fakeHost();
        for (const [element, message] of [
            [
                <Chart.LegendMarker key="m" />,
                "Chart.LegendMarker must be inside <Chart.LegendItem>",
            ],
            [
                <Chart.LegendLabel key="l" />,
                "Chart.LegendLabel must be inside <Chart.LegendItem>",
            ],
            [
                <Chart.TooltipTitle key="t" />,
                "Chart.TooltipTitle must be inside <Chart.Tooltip>",
            ],
            [
                <Chart.TooltipMarker key="k" />,
                "Chart.TooltipMarker must be inside <Chart.TooltipItem>",
            ],
            [
                <Chart.TooltipLabel key="b" />,
                "Chart.TooltipLabel must be inside <Chart.TooltipItem>",
            ],
        ] as const) {
            expect(() =>
                render(
                    <Chart.Root
                        rows={INNER_ROWS}
                        series={INNER_SERIES}
                        host={host}
                    >
                        {element}
                    </Chart.Root>,
                ),
            ).toThrow(message);
        }
        spy.mockRestore();
    });
});

const part = (container: Element, name: string) => [
    ...container.querySelectorAll(`[data-charts-part="${name}"]`),
];
