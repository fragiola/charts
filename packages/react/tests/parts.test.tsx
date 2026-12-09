// The parts of v1 (Issue #17): the seven review points, the parts for what the core draws
// (stacks, horizontal bars, curves, an empty state, brush handles, a crosshair per axis, the
// tooltip's placement and scope), and the position attributes on every one of them.
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ChartAxisTickLabels, formatAxisTicks } from "../src/format.ts";
import {
    Chart,
    type ChartBrushHandleState,
    type ChartContextValue,
    type ChartCrosshairLineState,
    type ChartDocument,
    type ChartTooltipState,
    createChartData,
    type HoverTarget,
    type Tick,
    typedChart,
} from "../src/index.ts";
import {
    BARS,
    Capture,
    createData,
    fakeHost,
    LINES,
} from "./fixtures/chart.tsx";

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

type Into = { current: ChartContextValue | null };
const INSETS = { start: 40, bottom: 20 };
const line = () => <Chart.Line />;
const part = (container: Element, name: string) => [
    ...container.querySelectorAll(`[data-charts-part="${name}"]`),
];

/** A chart over LINES with one data store for its life. */
function Lines(props: {
    into?: Into;
    plot?: React.ReactNode;
    children?: React.ReactNode;
    dir?: "ltr" | "rtl";
    document?: ChartDocument;
}) {
    const [data] = React.useState(createData);
    const [host] = React.useState(fakeHost);
    return (
        <Chart.Root
            document={props.document ?? LINES}
            data={data}
            host={host}
            insets={INSETS}
            dir={props.dir}
        >
            <Chart.Plot>
                <Chart.Series>{line}</Chart.Series>
                {props.plot}
            </Chart.Plot>
            {props.children}
            {props.into ? <Capture into={props.into} /> : null}
        </Chart.Root>
    );
}

const STACKED: ChartDocument = {
    ...BARS,
    axes: [
        { ...(BARS.axes[0] as object), barMode: "stacked" },
        BARS.axes[1],
    ] as ChartDocument["axes"],
};

const HORIZONTAL: ChartDocument = {
    version: 1,
    axes: [
        {
            id: "month",
            dimension: "y",
            scale: "band",
            categories: ["jan", "feb", "mar"],
        },
        { id: "amount", dimension: "x", scale: "linear" },
    ],
    series: [{ id: "h", kind: "bar", xAxisId: "amount", yAxisId: "month" }],
};

function Bars(props: {
    document: ChartDocument;
    into?: Into;
    plot?: React.ReactNode;
    children?: React.ReactNode;
}) {
    const [data] = React.useState(() => {
        const data = createData();
        data.set(
            "h",
            {
                x: new Float64Array([3, 5, 2]),
                y: new Float64Array([0, 1, 2]),
            },
            { sorted: false },
        );
        return data;
    });
    const [host] = React.useState(fakeHost);
    return (
        <Chart.Root document={props.document} data={data} host={host}>
            <Chart.Plot>
                <Chart.Series>{bars}</Chart.Series>
                {props.plot}
            </Chart.Plot>
            {props.children}
            {props.into ? <Capture into={props.into} /> : null}
        </Chart.Root>
    );
}
const bars = () => <Chart.Bars />;

describe("Chart.Line (review point 1)", () => {
    it("is never filled: a presentation attribute any CSS overrides, not a style", () => {
        const { container } = render(<Lines />);
        for (const path of part(container, "line")) {
            expect(path.getAttribute("fill")).toBe("none");
            expect(path.getAttribute("style")).toBeNull();
            expect(path.getAttribute("stroke")).toBeNull();
        }
        expect(part(container, "line")).toHaveLength(2);
    });

    it("an app's fill prop still wins, and the area is left to the app", () => {
        const { container } = render(
            <Chart.Root
                document={{
                    ...LINES,
                    series: [
                        {
                            id: "a",
                            kind: "area",
                            xAxisId: "x",
                            yAxisId: "y",
                            curve: "monotone",
                        },
                    ],
                }}
                data={createData()}
                host={fakeHost()}
            >
                <Chart.Plot>
                    <Chart.Series>
                        {() => (
                            <>
                                <Chart.Area />
                                <Chart.Line fill="red" />
                            </>
                        )}
                    </Chart.Series>
                </Chart.Plot>
            </Chart.Root>,
        );
        const [area] = part(container, "area");
        const [path] = part(container, "line");
        expect(path?.getAttribute("fill")).toBe("red");
        expect(area?.hasAttribute("fill")).toBe(false);
        // review point 3: the fill and the line of one series, each its own path
        expect(area?.getAttribute("d")).not.toBe(path?.getAttribute("d"));
        expect(area?.parentElement).toBe(path?.parentElement);
        // the curve is the document's: the parts say which
        expect(path?.getAttribute("data-curve")).toBe("monotone");
        expect(path?.getAttribute("d")).toContain("C");
    });
});

describe("the attributes the parts write", () => {
    /** Every attribute a bare part may write: positions, state, geometry, and four presentation ones. */
    const ALLOWED = new Set([
        // structure and semantics
        "style",
        "dir",
        "id",
        "role",
        "tabindex",
        "type",
        // geometry
        "d",
        "x",
        "y",
        "x1",
        "x2",
        "y1",
        "y2",
        "cx",
        "cy",
        "r",
        "dy",
        "width",
        "height",
        "transform",
        "clip-path",
        "pointer-events",
        // presentation attributes, each one overridden by any CSS rule: a line is not filled,
        // a tick label is anchored on its tick
        "fill",
        "text-anchor",
        "dominant-baseline",
    ]);

    it("are data-*, aria-*, geometry and the listed presentation attributes only", () => {
        const into: Into = { current: null };
        const { container } = render(
            <Lines
                into={into}
                plot={
                    <>
                        <Chart.Gridlines axisId="y" />
                        <Chart.Axis axisId="x">
                            <Chart.AxisLine />
                            <Chart.AxisTicks format={formatAxisTicks} />
                        </Chart.Axis>
                        <Chart.Crosshair scope="axis" />
                        <Chart.Brush />
                        <Chart.BrushHandle edge="start" />
                        <Chart.BrushHandle edge="end" />
                        <Chart.SelectedPoints />
                    </>
                }
            >
                <Chart.Tooltip>{() => null}</Chart.Tooltip>
                <Chart.Empty />
                <Chart.Legend>
                    {(series) => <Chart.LegendItem seriesId={series.id} />}
                </Chart.Legend>
            </Lines>,
        );
        // gridlines cross the plot: they are on no edge
        const gridlines = container.querySelector(
            '[data-charts-part="gridlines"]',
        );
        expect(gridlines?.getAttribute("data-axis-id")).toBe("y");
        expect(gridlines?.getAttribute("data-dimension")).toBe("y");
        expect(gridlines?.hasAttribute("data-edge")).toBe(false);
        act(() => {
            into.current?.model.run("brush.set", {
                ranges: [{ axisId: "x", range: [200_000, 400_000] }],
            });
            into.current?.model.run("selection.set", {
                points: [{ seriesId: "a", index: 500 }],
            });
            into.current?.engine.run("hover-at", { x: 500, y: 190 });
        });
        const written = new Map<string, string>();
        for (const element of container.querySelectorAll("*")) {
            for (const { name, value } of element.attributes) {
                if (name.startsWith("data-") || name.startsWith("aria-"))
                    continue;
                written.set(
                    name,
                    `${element.getAttribute("data-charts-part")}=${value}`,
                );
            }
        }
        expect(
            [...written.keys()].filter((name) => !ALLOWED.has(name)),
        ).toEqual([]);
        // the only fill the adapter writes is a line's `none`
        expect(
            [...container.querySelectorAll("[fill]")].map(
                (element) =>
                    `${element.getAttribute("data-charts-part")}:${element.getAttribute("fill")}`,
            ),
        ).toEqual(["line:none", "line:none"]);
        expect(container.querySelectorAll("[class], [stroke]")).toHaveLength(0);
    });
});

describe("Chart.AxisTicks (review point 2)", () => {
    const tick = (value: Tick) => (
        <Chart.AxisTick tick={value}>
            <Chart.AxisTickMark />
            <Chart.AxisTickLabel>{value.value}</Chart.AxisTickLabel>
        </Chart.AxisTick>
    );

    it("composes with Chart.AxisLine in one Chart.Axis", () => {
        const { container } = render(
            <Lines
                plot={
                    <Chart.Axis axisId="y">
                        <Chart.AxisLine />
                        <Chart.AxisTicks>{tick}</Chart.AxisTicks>
                    </Chart.Axis>
                }
            />,
        );
        const axes = part(container, "axis");
        expect(axes).toHaveLength(1);
        const [axis] = axes;
        expect(axis?.getAttribute("data-axis-id")).toBe("y");
        expect(
            axis?.querySelectorAll('[data-charts-part="axis-line"]'),
        ).toHaveLength(1);
        const ticks = part(container, "axis-tick");
        expect(ticks.length).toBeGreaterThan(2);
        for (const element of ticks) {
            expect(element.parentElement).toBe(axis);
            expect(element.getAttribute("data-axis-id")).toBe("y");
        }
    });

    it("renders bare ticks with a mark and no text when it has no children and no format", () => {
        const { container } = render(
            <Lines
                plot={
                    <Chart.Axis axisId="x">
                        <Chart.AxisTicks />
                    </Chart.Axis>
                }
            />,
        );
        const ticks = part(container, "axis-tick");
        expect(ticks.length).toBeGreaterThan(2);
        expect(part(container, "axis-tick-mark")).toHaveLength(ticks.length);
        expect(part(container, "axis-tick-label")).toHaveLength(0);
        expect(container.textContent).toBe("");
    });

    it("points marks and labels away from the plot on every edge, mirrored in rtl", () => {
        const axes = (
            <>
                <Chart.Axis axisId="x">
                    <Chart.AxisTicks>{tick}</Chart.AxisTicks>
                </Chart.Axis>
                <Chart.Axis axisId="x" edge="top">
                    <Chart.AxisTicks>{tick}</Chart.AxisTicks>
                </Chart.Axis>
                <Chart.Axis axisId="y">
                    <Chart.AxisTicks>{tick}</Chart.AxisTicks>
                </Chart.Axis>
                <Chart.Axis axisId="y" edge="end">
                    <Chart.AxisTicks>{tick}</Chart.AxisTicks>
                </Chart.Axis>
            </>
        );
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
        const ltr = render(<Lines plot={axes} />);
        expect(read(ltr.container, "bottom")).toEqual([
            "0",
            "6",
            "0",
            "8",
            "middle",
            "hanging",
        ]);
        expect(read(ltr.container, "top")).toEqual([
            "0",
            "-6",
            "0",
            "-8",
            "middle",
            "auto",
        ]);
        expect(read(ltr.container, "start")).toEqual([
            "-6",
            "0",
            "-8",
            "0",
            "end",
            "middle",
        ]);
        expect(read(ltr.container, "end")).toEqual([
            "6",
            "0",
            "8",
            "0",
            "start",
            "middle",
        ]);
        ltr.unmount();
        const rtl = render(<Lines plot={axes} dir="rtl" />);
        // the start edge is on the right: its marks and labels go right, and the label still
        // ends at the axis (`end` is the left side of right-to-left text)
        expect(read(rtl.container, "start")).toEqual([
            "6",
            "0",
            "8",
            "0",
            "end",
            "middle",
        ]);
        expect(read(rtl.container, "end").slice(0, 3)).toEqual([
            "-6",
            "0",
            "-8",
        ]);
    });

    it("takes its offset and the mark's length from the app", () => {
        const { container } = render(
            <Lines
                plot={
                    <Chart.Axis axisId="x">
                        <Chart.AxisTicks>
                            {(value) => (
                                <Chart.AxisTick tick={value}>
                                    <Chart.AxisTickMark length={-4} />
                                    <Chart.AxisTickLabel
                                        offset={20}
                                        lines={["a", "b"]}
                                    />
                                </Chart.AxisTick>
                            )}
                        </Chart.AxisTicks>
                    </Chart.Axis>
                }
            />,
        );
        expect(part(container, "axis-tick-mark")[0]?.getAttribute("y2")).toBe(
            "-4",
        );
        const label = part(container, "axis-tick-label")[0];
        expect(label?.getAttribute("y")).toBe("20");
        const lines = [...(label?.children ?? [])];
        expect(lines.map((entry) => entry.textContent)).toEqual(["a", "b"]);
        expect(lines.map((entry) => entry.getAttribute("dy"))).toEqual([
            "0em",
            "1.2em",
        ]);
        expect(
            lines.every(
                (entry) =>
                    entry.getAttribute("data-charts-part") ===
                    "axis-tick-label-line",
            ),
        ).toBe(true);
    });
});

describe("default tick labels", () => {
    it("the main entry formats nothing: Chart.AxisTicks takes a formatter", () => {
        const { container } = render(
            <Lines
                plot={
                    <Chart.Axis axisId="y">
                        <Chart.AxisTicks
                            format={(axis) =>
                                formatAxisTicks(axis, { locale: "en-US" })
                            }
                        />
                    </Chart.Axis>
                }
            />,
        );
        const labels = part(container, "axis-tick-label").map(
            (label) => label.textContent,
        );
        expect(labels.length).toBeGreaterThan(2);
        // the y extent of the fixture is -10..10
        expect(labels).toContain("0");
        expect(labels).toContain("-8");
        expect(labels.every((label) => /^-?\d+$/.test(label ?? ""))).toBe(true);
    });

    it("ChartAxisTickLabels (the format entry) renders each tick's Intl-formatted value", () => {
        const into: Into = { current: null };
        const { container } = render(
            <Lines
                into={into}
                plot={
                    <>
                        <Chart.Axis axisId="x">
                            <Chart.AxisLine />
                            <ChartAxisTickLabels
                                locale="en-US"
                                timeZone="UTC"
                            />
                        </Chart.Axis>
                        <Chart.Axis axisId="y">
                            <ChartAxisTickLabels locale="de-DE" />
                        </Chart.Axis>
                    </>
                }
            />,
        );
        const view = into.current?.engine.get("view");
        const xAxis = view?.axisBy.x;
        if (!xAxis) throw new Error("no axis");
        const expected = formatAxisTicks(xAxis, {
            locale: "en-US",
            timeZone: "UTC",
        });
        const x = container.querySelector('[data-axis-id="x"]');
        const labels = [
            ...(x?.querySelectorAll('[data-charts-part="axis-tick-label"]') ??
                []),
        ];
        expect(labels).toHaveLength(expected.length);
        expect(labels.map((label) => label.textContent)).toEqual(
            expected.map((label) => label.lines.join("")),
        );
        // dates come as lines: the fine part, and the coarse part where it changes
        expect(
            labels[0]?.querySelectorAll(
                '[data-charts-part="axis-tick-label-line"]',
            ).length,
        ).toBe(expected[0]?.lines.length);
        // a zoom changes the ticks, and the labels with them
        act(() => {
            into.current?.model.run("viewport.zoom", {
                axisId: "y",
                domain: [0, 2.5],
            });
        });
        const y = container.querySelector('[data-axis-id="y"]');
        const numbers = [
            ...(y?.querySelectorAll('[data-charts-part="axis-tick-label"]') ??
                []),
        ].map((label) => label.textContent);
        // German decimals: the app's locale, not the library's text
        expect(numbers).toContain("0,2");
        expect(numbers).toContain("2,4");
    });

    it("labels a band axis with the document's categories", () => {
        const { container } = render(
            <Bars
                document={BARS}
                plot={
                    <Chart.Axis axisId="x">
                        <ChartAxisTickLabels />
                    </Chart.Axis>
                }
            />,
        );
        expect(
            part(container, "axis-tick-label").map(
                (label) => label.textContent,
            ),
        ).toEqual(["jan", "feb", "mar"]);
    });
});

describe("the tooltip (review point 4)", () => {
    /** jsdom lays nothing out: every tooltip is given this size. */
    function sized(width: number, height: number) {
        vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(
            width,
        );
        vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(
            height,
        );
    }
    const at = (element: Element | undefined | null) => {
        // jsdom writes `translate(10px, 0px)` back as `translate(10px)`
        const match = /translate\((-?\d+)px(?:, (-?\d+)px)?\)/.exec(
            (element as HTMLElement).style.transform,
        );
        return [Number(match?.[1]), Number(match?.[2] ?? 0)];
    };

    it("opens beside the point at its offset, on the side asked for", () => {
        sized(100, 40);
        const into: Into = { current: null };
        const { container } = render(
            <Lines into={into}>
                <Chart.Tooltip side="right" offset={12}>
                    {() => null}
                </Chart.Tooltip>
            </Lines>,
        );
        act(() => {
            into.current?.engine.run("hover-at", { x: 300, y: 190 });
        });
        const target = into.current?.engine.get("hover")?.target;
        if (!target) throw new Error("no target");
        const [tooltip] = part(container, "tooltip");
        expect(at(tooltip)).toEqual([
            Math.round(target.px + 12),
            Math.round(target.py - 20),
        ]);
        expect(tooltip?.getAttribute("data-side")).toBe("right");
        expect(tooltip?.getAttribute("data-align")).toBe("center");
        expect(tooltip?.getAttribute("data-series-id")).toBe(target.seriesId);
        expect(tooltip?.getAttribute("data-series-index")).toBe(
            target.seriesId === "a" ? "1" : "2",
        );
        expect(tooltip?.getAttribute("data-index")).toBe(String(target.index));
        // structural style only: no translate of the app's is involved
        expect([...(tooltip as HTMLElement).style].sort()).toEqual([
            "left",
            "pointer-events",
            "position",
            "top",
            "transform",
        ]);
    });

    it("is placed again when only its content changes size", () => {
        sized(100, 40);
        const observed: { callback?: () => void; target?: Element } = {};
        vi.stubGlobal(
            "ResizeObserver",
            class {
                constructor(callback: () => void) {
                    observed.callback = callback;
                }
                observe(target: Element) {
                    observed.target = target;
                }
                disconnect() {
                    observed.target = undefined;
                }
            },
        );
        const into: Into = { current: null };
        const { container, unmount } = render(
            <Lines into={into}>
                <Chart.Tooltip side="right" offset={12}>
                    {() => null}
                </Chart.Tooltip>
            </Lines>,
        );
        act(() => {
            into.current?.engine.run("hover-at", { x: 300, y: 190 });
        });
        const target = into.current?.engine.get("hover")?.target;
        if (!target) throw new Error("no target");
        const [tooltip] = part(container, "tooltip");
        expect(observed.target).toBe(tooltip);
        expect(at(tooltip)[1]).toBe(Math.round(target.py - 20));
        // the app's content grew with no render of the tooltip: its observer places it again
        sized(100, 80);
        act(() => observed.callback?.());
        expect(at(tooltip)[1]).toBe(Math.round(target.py - 40));
        unmount();
        expect(observed.target).toBeUndefined();
        vi.unstubAllGlobals();
    });

    it("flips when it would leave the plot, and never leaves it", () => {
        sized(100, 40);
        const into: Into = { current: null };
        const states: ChartTooltipState[] = [];
        const { container } = render(
            <Lines into={into}>
                <Chart.Tooltip>
                    {(_target, state) => {
                        states.push(state);
                        return null;
                    }}
                </Chart.Tooltip>
            </Lines>,
        );
        act(() => {
            into.current?.engine.run("hover-at", { x: 980, y: 190 });
        });
        const target = into.current?.engine.get("hover")?.target;
        const plot = into.current?.engine.get("view").plot;
        if (!target || !plot) throw new Error("no target");
        const [tooltip] = part(container, "tooltip");
        expect(tooltip?.getAttribute("data-side")).toBe("left");
        expect(states.at(-1)?.side).toBe("left");
        expect(at(tooltip)[0]).toBe(Math.round(target.px - 8 - 100));
        // near the plot's top the tooltip moves down along its side to stay in the plot
        act(() => {
            into.current?.engine.run("hover-at", { x: 500, y: 1 });
        });
        const [x, y] = at(part(container, "tooltip")[0]);
        expect(y).toBeGreaterThanOrEqual(plot.y);
        expect(x).toBeGreaterThanOrEqual(plot.x);
        expect((x as number) + 100).toBeLessThanOrEqual(plot.x + plot.width);
        expect((y as number) + 40).toBeLessThanOrEqual(plot.y + plot.height);
    });

    it('lists every series at the place with scope="axis", anchored on the pointer across the axis', () => {
        sized(100, 40);
        const into: Into = { current: null };
        let seen: readonly HoverTarget[] = [];
        const { container } = render(
            <Lines into={into}>
                <Chart.Tooltip scope="axis" side="bottom" align="start">
                    {(_target, state) => {
                        seen = state.points;
                        return (
                            <ul>
                                {state.points.map((point) => (
                                    <li key={point.seriesId}>
                                        {point.seriesId}
                                    </li>
                                ))}
                            </ul>
                        );
                    }}
                </Chart.Tooltip>
            </Lines>,
        );
        act(() => {
            into.current?.engine.run("hover-at", { x: 300, y: 100 });
        });
        const target = into.current?.engine.get("hover")?.target;
        if (!target) throw new Error("no target");
        const [tooltip] = part(container, "tooltip");
        expect(seen.map((point) => point.seriesId)).toEqual(["a", "b"]);
        expect(seen).toBe(into.current?.engine.get("hover-points"));
        expect(tooltip?.textContent).toBe("ab");
        expect(tooltip?.getAttribute("data-scope")).toBe("axis");
        // x: the place on the axis; y: the pointer, below it by the offset
        expect(at(tooltip)).toEqual([Math.round(target.px), 108]);
    });
});

describe("the crosshair per axis", () => {
    it("draws a line per axis, each with its axis' value in its state", () => {
        const into: Into = { current: null };
        const states = new Map<string, ChartCrosshairLineState>();
        const { container } = render(
            <Lines
                into={into}
                plot={
                    <Chart.Crosshair>
                        <Chart.CrosshairLine
                            axisId="x"
                            className={(state) => {
                                states.set("x", state);
                                return undefined;
                            }}
                        />
                        <Chart.CrosshairLine
                            axisId="y"
                            snap={false}
                            className={(state) => {
                                states.set("y", state);
                                return undefined;
                            }}
                        />
                    </Chart.Crosshair>
                }
            />,
        );
        act(() => {
            into.current?.engine.run("hover-at", { x: 300, y: 100 });
        });
        const target = into.current?.engine.get("hover")?.target;
        const values = into.current?.engine.get("hover-values");
        if (!target || !values) throw new Error("no hover");
        const [x, y] = part(container, "crosshair-line");
        expect(x?.getAttribute("data-axis-id")).toBe("x");
        expect(x?.getAttribute("data-dimension")).toBe("x");
        // snapped: through the hovered point, whose x value the state holds
        expect(x?.getAttribute("x1")).toBe(String(target.px));
        expect(states.get("x")?.value).toBeCloseTo(target.x, 6);
        expect(y?.getAttribute("data-axis-id")).toBe("y");
        expect(y?.getAttribute("data-dimension")).toBe("y");
        // not snapped: at the pointer, with the pointer's value on that axis
        expect(y?.getAttribute("y1")).toBe("100");
        expect(states.get("y")?.value).toBeCloseTo(values.y as number, 6);
        expect(states.get("y")?.position).toBe(100);
    });

    it('marks every series at the place with scope="axis" (review point 7 on the markers)', () => {
        const into: Into = { current: null };
        const { container } = render(
            <Lines into={into} plot={<Chart.Crosshair scope="axis" />} />,
        );
        act(() => {
            into.current?.engine.run("hover-at", { x: 300, y: 100 });
        });
        const markers = part(container, "crosshair-marker");
        expect(
            markers.map((marker) => [
                marker.getAttribute("data-series-id"),
                marker.getAttribute("data-series-index"),
            ]),
        ).toEqual([
            ["a", "1"],
            ["b", "2"],
        ]);
        const index = into.current?.engine.get("hover")?.target?.index;
        expect(
            markers.every(
                (marker) => marker.getAttribute("data-index") === String(index),
            ),
        ).toBe(true);
        expect(
            part(container, "crosshair")[0]?.getAttribute("data-scope"),
        ).toBe("axis");
    });

    it("stands on the middle of the band on a band axis", () => {
        const into: Into = { current: null };
        let state: ChartCrosshairLineState | undefined;
        const { container } = render(
            <Bars
                document={BARS}
                into={into}
                plot={
                    <Chart.Crosshair>
                        <Chart.CrosshairLine
                            axisId="x"
                            className={(next) => {
                                state = next;
                                return undefined;
                            }}
                        />
                    </Chart.Crosshair>
                }
            />,
        );
        const scale = into.current?.engine.get("view").axisBy.x?.scale;
        if (scale?.kind !== "band") throw new Error("no band");
        // over the second band, above every bar: no point is hovered
        const middle = scale.position(1) + scale.bandwidth / 2;
        act(() => {
            into.current?.engine.run("hover-at", { x: middle - 20, y: 2 });
        });
        expect(into.current?.engine.get("hover")?.target).toBeNull();
        expect(
            Number(part(container, "crosshair-line")[0]?.getAttribute("x1")),
        ).toBeCloseTo(middle, 6);
        expect(state?.value).toBe(1);
    });
});

describe("bars: grouped, stacked, horizontal", () => {
    it("every series part says its series' index (review point 7)", () => {
        const into: Into = { current: null };
        const { container } = render(<Bars document={BARS} into={into} />);
        const rects = part(container, "bar");
        expect(rects).toHaveLength(6);
        expect(
            rects.map((bar) => [
                bar.getAttribute("data-series-id"),
                bar.getAttribute("data-series-index"),
                bar.getAttribute("data-index"),
            ]),
        ).toEqual([
            ["p", "1", "0"],
            ["p", "1", "1"],
            ["p", "1", "2"],
            ["q", "2", "0"],
            ["q", "2", "1"],
            ["q", "2", "2"],
        ]);
        for (const bar of rects) {
            expect(bar.getAttribute("data-orientation")).toBe("vertical");
            expect(bar.hasAttribute("data-stacked")).toBe(false);
        }
        // hiding the first series moves no index
        act(() => {
            into.current?.model.run("series.hide", { seriesId: "p" });
        });
        expect(
            part(container, "bar").map((bar) =>
                bar.getAttribute("data-series-index"),
            ),
        ).toEqual(["2", "2", "2"]);
    });

    it("stacked bars pile in one column and say so", () => {
        const { container } = render(<Bars document={STACKED} />);
        const rects = part(container, "bar");
        expect(rects).toHaveLength(6);
        const of = (seriesId: string, index: number) =>
            rects.find(
                (bar) =>
                    bar.getAttribute("data-series-id") === seriesId &&
                    bar.getAttribute("data-index") === String(index),
            ) as Element;
        const number = (bar: Element, name: string) =>
            Number(bar.getAttribute(name));
        // the same column, the second series on top of the first
        expect(number(of("q", 0), "x")).toBeCloseTo(number(of("p", 0), "x"));
        expect(
            number(of("q", 0), "y") + number(of("q", 0), "height"),
        ).toBeCloseTo(number(of("p", 0), "y"));
        for (const bar of rects) {
            expect(bar.hasAttribute("data-stacked")).toBe(true);
        }
        expect(
            part(container, "series").every((series) =>
                series.hasAttribute("data-stacked"),
            ),
        ).toBe(true);
    });

    it("horizontal bars grow along x and say so", () => {
        const { container } = render(<Bars document={HORIZONTAL} />);
        const rects = part(container, "bar");
        expect(rects).toHaveLength(3);
        const widths = rects.map((bar) => Number(bar.getAttribute("width")));
        // values 3, 5, 2 from zero
        expect((widths[1] as number) / (widths[0] as number)).toBeCloseTo(
            5 / 3,
        );
        expect(new Set(rects.map((bar) => bar.getAttribute("x"))).size).toBe(1);
        for (const bar of rects) {
            expect(bar.getAttribute("data-orientation")).toBe("horizontal");
        }
        expect(
            part(container, "series")[0]?.getAttribute("data-orientation"),
        ).toBe("horizontal");
    });

    it("points carry their series' index too", () => {
        const { container } = render(
            <Chart.Root
                document={{
                    ...LINES,
                    series: [
                        { id: "a", kind: "line", xAxisId: "x", yAxisId: "y" },
                        {
                            id: "s",
                            kind: "scatter",
                            xAxisId: "x",
                            yAxisId: "y",
                        },
                    ],
                }}
                data={(() => {
                    const data = createChartData();
                    const x = new Float64Array([0, 1000, 2000]);
                    data.set("a", { x, y: new Float64Array([1, 2, 3]) });
                    data.set("s", { x, y: new Float64Array([3, 2, 1]) });
                    return data;
                })()}
                host={fakeHost()}
            >
                <Chart.Plot>
                    <Chart.Series kind="scatter">
                        {() => <Chart.Points />}
                    </Chart.Series>
                </Chart.Plot>
            </Chart.Root>,
        );
        const points = part(container, "point");
        expect(points).toHaveLength(3);
        expect(
            points.map((point) => [
                point.getAttribute("data-series-index"),
                point.getAttribute("data-index"),
            ]),
        ).toEqual([
            ["2", "0"],
            ["2", "1"],
            ["2", "2"],
        ]);
    });
});

describe("a point's shape: the cue beside colour", () => {
    const SCATTER: ChartDocument = {
        ...LINES,
        series: [{ id: "s", kind: "scatter", xAxisId: "x", yAxisId: "y" }],
    };
    const scatter = () => {
        const data = createChartData();
        data.set("s", {
            x: new Float64Array([0, 1000]),
            y: new Float64Array([1, 2]),
        });
        return data;
    };

    it("draws no point for a missing value", () => {
        const data = createChartData();
        data.set("s", {
            x: new Float64Array([0, 1000, 2000]),
            y: new Float64Array([1, Number.NaN, 3]),
        });
        const { container } = render(
            <Chart.Root
                document={SCATTER}
                data={data}
                width={300}
                height={200}
                host={fakeHost()}
            >
                <Chart.Plot>
                    <Chart.Series>{() => <Chart.Points />}</Chart.Series>
                </Chart.Plot>
            </Chart.Root>,
        );
        expect(
            part(container, "point").map((point) =>
                point.getAttribute("data-index"),
            ),
        ).toEqual(["0", "2"]);
    });

    it("draws no element past `max` points, and the app sets where that is", () => {
        const draw = (max?: number) =>
            part(
                render(
                    <Chart.Root
                        document={SCATTER}
                        data={scatter()}
                        host={fakeHost()}
                    >
                        <Chart.Plot>
                            <Chart.Series>
                                {() =>
                                    max === undefined ? (
                                        <Chart.Points />
                                    ) : (
                                        <Chart.Points max={max} />
                                    )
                                }
                            </Chart.Series>
                        </Chart.Plot>
                    </Chart.Root>,
                ).container,
                "point",
            );
        expect(draw()).toHaveLength(2);
        expect(draw(2)).toHaveLength(2);
        expect(draw(1)).toHaveLength(0);
    });

    it("is a circle by default; another shape is a path of the same place and size, with data-shape", () => {
        const { container } = render(
            <Chart.Root document={SCATTER} data={scatter()} host={fakeHost()}>
                <Chart.Plot>
                    <Chart.Series>{() => <Chart.Points />}</Chart.Series>
                    <Chart.Series>
                        {() => <Chart.Points shape="diamond" />}
                    </Chart.Series>
                    <Chart.Series>
                        {() => (
                            <Chart.Points>
                                {(point) => (
                                    <Chart.Point
                                        point={point}
                                        shape="triangle"
                                        r={5}
                                    />
                                )}
                            </Chart.Points>
                        )}
                    </Chart.Series>
                </Chart.Plot>
            </Chart.Root>,
        );
        const points = part(container, "point");
        expect(points.map((point) => point.tagName)).toEqual([
            "circle",
            "circle",
            "path",
            "path",
            "path",
            "path",
        ]);
        expect(points.map((point) => point.getAttribute("data-shape"))).toEqual(
            [null, null, "diamond", "diamond", "triangle", "triangle"],
        );
        const cx = Number(points[0]?.getAttribute("cx"));
        const cy = Number(points[0]?.getAttribute("cy"));
        // a diamond of radius 3 around the same pixel
        expect(points[2]?.getAttribute("d")).toBe(
            `M${cx},${cy - 3}L${cx + 3},${cy}L${cx},${cy + 3}L${cx - 3},${cy}Z`,
        );
        // the radius is the `r` prop: a path takes no `r` attribute
        expect(points[4]?.getAttribute("d")).toBe(
            `M${cx},${cy - 5}L${cx + 5},${cy + 5}L${cx - 5},${cy + 5}Z`,
        );
        expect(points[4]?.hasAttribute("r")).toBe(false);
        expect(points[2]?.getAttribute("data-series-index")).toBe("1");
    });
});

describe("the legend", () => {
    const item = (series: { id: string }) => (
        <Chart.LegendItem seriesId={series.id} />
    );

    it("items say their kind and their stack", () => {
        const { container } = render(
            <Bars document={STACKED}>
                <Chart.Legend>{item}</Chart.Legend>
            </Bars>,
        );
        const items = part(container, "legend-item");
        expect(
            items.map((entry) => [
                entry.getAttribute("data-series-id"),
                entry.getAttribute("data-series-index"),
                entry.getAttribute("data-kind"),
                entry.hasAttribute("data-stack"),
            ]),
        ).toEqual([
            ["p", "1", "bar", true],
            ["q", "2", "bar", true],
        ]);
        // the two pile in one stack
        expect(items[0]?.getAttribute("data-stack")).toBe(
            items[1]?.getAttribute("data-stack"),
        );
    });

    it("grouped bars are in no stack; `reversed` lists the last series first", () => {
        const { container } = render(
            <Bars document={BARS}>
                <Chart.Legend reversed>{item}</Chart.Legend>
            </Bars>,
        );
        const items = part(container, "legend-item");
        expect(
            items.map((entry) => entry.getAttribute("data-series-id")),
        ).toEqual(["q", "p"]);
        expect(items.every((entry) => !entry.hasAttribute("data-stack"))).toBe(
            true,
        );
        expect(
            part(container, "legend")[0]?.hasAttribute("data-reversed"),
        ).toBe(true);
    });
});

function EmptyChart(props: {
    data: ReturnType<typeof createChartData>;
    into?: Into;
    onRender?: () => void;
}) {
    const [host] = React.useState(fakeHost);
    return (
        <Chart.Root
            document={LINES}
            data={props.data}
            host={host}
            insets={INSETS}
        >
            <Chart.Plot>
                <Chart.Series>{line}</Chart.Series>
            </Chart.Plot>
            <Chart.Empty
                className={() => {
                    props.onRender?.();
                    return undefined;
                }}
            >
                <p>No data yet</p>
            </Chart.Empty>
            {props.into ? <Capture into={props.into} /> : null}
        </Chart.Root>
    );
}

describe("Chart.Empty", () => {
    it("shows the app's children over the plot while no series has a point", () => {
        const data = createChartData();
        const into: Into = { current: null };
        const { container } = render(<EmptyChart data={data} into={into} />);
        const [empty] = part(container, "empty") as HTMLElement[];
        expect(empty?.textContent).toBe("No data yet");
        // no role, no name: the app's
        expect(empty?.getAttribute("role")).toBeNull();
        expect(empty?.getAttribute("aria-label")).toBeNull();
        const plot = into.current?.engine.get("view").plot;
        expect(empty?.style.position).toBe("absolute");
        expect(empty?.style.left).toBe(`${plot?.x}px`);
        expect(empty?.style.top).toBe(`${plot?.y}px`);
        expect(empty?.style.width).toBe(`${plot?.width}px`);
        expect(empty?.style.height).toBe(`${plot?.height}px`);
        expect(empty?.parentElement?.getAttribute("data-charts-part")).toBe(
            "root",
        );
        act(() => {
            data.set("a", {
                x: new Float64Array([0, 1000]),
                y: new Float64Array([1, 2]),
            });
        });
        expect(part(container, "empty")).toHaveLength(0);
        act(() => {
            data.delete("a");
        });
        expect(part(container, "empty")).toHaveLength(1);
    });

    it("an empty series is no data; a hidden one with points is", () => {
        const data = createChartData();
        const into: Into = { current: null };
        data.set("a", { x: new Float64Array(0), y: new Float64Array(0) });
        const { container } = render(<EmptyChart data={data} into={into} />);
        expect(part(container, "empty")).toHaveLength(1);
        act(() => {
            data.append("a", { x: [0], y: [1] });
        });
        expect(part(container, "empty")).toHaveLength(0);
        act(() => {
            into.current?.model.run("series.hide", { seriesId: "a" });
        });
        expect(part(container, "empty")).toHaveLength(0);
    });

    it("reads the emptiness only: data changes that keep it render it zero times", () => {
        const data = createChartData();
        const into: Into = { current: null };
        let renders = 0;
        const { container } = render(
            <EmptyChart
                data={data}
                into={into}
                onRender={() => {
                    renders++;
                }}
            />,
        );
        expect(renders).toBeGreaterThan(0);
        act(() => {
            data.set("a", { x: [0, 1000], y: [1, 2] });
        });
        expect(part(container, "empty")).toHaveLength(0);
        const settled = renders;
        act(() => {
            data.append("a", { x: [2000], y: [3] });
            data.set("b", { x: [0, 1000], y: [5, 6] });
            data.update("a", { x: 2000, y: 9 });
            data.delete("b");
            into.current?.model.run("viewport.zoom", {
                axisId: "x",
                domain: [0, 1000],
            });
            into.current?.engine.run("hover-at", { x: 300, y: 100 });
        });
        expect(renders).toBe(settled);
        expect(part(container, "empty")).toHaveLength(0);
    });
});

const valueText = (state: ChartBrushHandleState) =>
    `${state.edge} at ${state.value / 1000} s`;

describe("the brush and its handles", () => {
    const handles = (
        <>
            <Chart.Brush />
            <Chart.BrushHandle edge="start" />
            <Chart.BrushHandle edge="end" size={10} />
        </>
    );

    it("renders a handle on each end while there is a brush, as sliders", () => {
        const into: Into = { current: null };
        const { container } = render(<Lines into={into} plot={handles} />);
        expect(part(container, "brush-handle")).toHaveLength(0);
        act(() => {
            into.current?.model.run("brush.set", {
                ranges: [{ axisId: "x", range: [200_000, 400_000] }],
            });
        });
        const [brush] = part(container, "brush");
        const [start, end] = part(container, "brush-handle");
        const number = (element: Element | undefined, name: string) =>
            Number(element?.getAttribute(name));
        // each centred on its end of the region, across the brush
        expect(number(start, "x") + 4).toBeCloseTo(number(brush, "x"));
        expect(number(end, "x") + 5).toBeCloseTo(
            number(brush, "x") + number(brush, "width"),
        );
        expect(number(end, "width")).toBe(10);
        expect(start?.getAttribute("height")).toBe(
            brush?.getAttribute("height"),
        );
        expect(start?.getAttribute("data-edge")).toBe("start");
        expect(start?.getAttribute("data-axis-id")).toBe("x");
        expect(start?.getAttribute("data-dimension")).toBe("x");
        expect(start?.getAttribute("role")).toBe("slider");
        expect(start?.getAttribute("tabindex")).toBe("0");
        expect(start?.getAttribute("aria-orientation")).toBe("horizontal");
        expect(start?.getAttribute("aria-valuenow")).toBe("200000");
        expect(end?.getAttribute("aria-valuenow")).toBe("400000");
        expect(start?.getAttribute("aria-valuemin")).toBe("0");
        expect(start?.getAttribute("aria-valuemax")).toBe("999000");
        // the region and its handles take the pointer; no name of the adapter's
        expect(brush?.getAttribute("pointer-events")).toBe("all");
        expect(start?.getAttribute("pointer-events")).toBe("all");
        expect(start?.hasAttribute("aria-label")).toBe(false);
        expect(start?.hasAttribute("data-outside")).toBe(false);
        // the body is no tab stop unless the app asks
        expect(brush?.hasAttribute("tabindex")).toBe(false);
        expect(brush?.hasAttribute("role")).toBe(false);
    });

    it("a handle's slider ends are the axis' whole extent on a zoomed chart, its value text the app's", () => {
        const into: Into = { current: null };
        const { container } = render(
            <Lines
                into={into}
                plot={
                    <>
                        <Chart.Brush />
                        <Chart.BrushHandle
                            edge="start"
                            aria-label="From"
                            valueText={valueText}
                        />
                        <Chart.BrushHandle edge="end" aria-label="To" />
                    </>
                }
            />,
        );
        act(() => {
            into.current?.model.run("brush.set", {
                ranges: [{ axisId: "x", range: [200_000, 400_000] }],
            });
            // the brush is left outside the zoomed view
            into.current?.model.run("viewport.zoom", {
                axisId: "x",
                domain: [500_000, 600_000],
            });
        });
        const [start, end] = part(container, "brush-handle");
        for (const handle of [start, end]) {
            const now = Number(handle?.getAttribute("aria-valuenow"));
            expect(handle?.getAttribute("aria-valuemin")).toBe("0");
            expect(handle?.getAttribute("aria-valuemax")).toBe("999000");
            expect(now).toBeGreaterThanOrEqual(0);
            expect(now).toBeLessThanOrEqual(999_000);
        }
        // drawn at the plot's left edge, where the range runs out of view: never off the plot
        const plot = into.current?.engine.get("view").plot;
        for (const handle of [start, end]) {
            expect(handle?.hasAttribute("data-outside")).toBe(true);
            const x = Number(handle?.getAttribute("x"));
            expect(x + Number(handle?.getAttribute("width")) / 2).toBe(plot?.x);
        }
        const [brush] = part(container, "brush");
        expect(brush?.getAttribute("width")).toBe("0");
        // the words are the app's, from the handle's state; without them there are none
        expect(start?.getAttribute("aria-valuetext")).toBe("start at 200 s");
        expect(end?.hasAttribute("aria-valuetext")).toBe(false);
        expect(start?.getAttribute("aria-label")).toBe("From");
    });

    it("the body drags the range, and with `focusable` is a slider whose keys move it", () => {
        const into: Into = { current: null };
        const { container } = render(
            <Lines
                into={into}
                plot={
                    <Chart.Brush
                        focusable
                        aria-label="Range"
                        valueText={(state) =>
                            `${state.view.ranges[0]?.range[0]} on`
                        }
                    />
                }
            />,
        );
        act(() => {
            into.current?.model.run("brush.set", {
                ranges: [{ axisId: "x", range: [200_000, 400_000] }],
            });
        });
        const [brush] = part(container, "brush");
        if (!brush) throw new Error("no brush");
        expect(brush.getAttribute("role")).toBe("slider");
        expect(brush.getAttribute("tabindex")).toBe("0");
        expect(brush.getAttribute("aria-orientation")).toBe("horizontal");
        expect(brush.getAttribute("aria-valuenow")).toBe("200000");
        expect(brush.getAttribute("aria-valuemin")).toBe("0");
        // the lower end goes as far as the range fits
        expect(brush.getAttribute("aria-valuemax")).toBe("799000");
        expect(brush.getAttribute("aria-valuetext")).toBe("200000 on");
        act(() => {
            fireEvent.keyDown(brush, { key: "End" });
        });
        const moved = into.current?.model.get("brush")?.ranges[0]?.range;
        expect(moved?.[0]).toBeCloseTo(799_000, 3);
        expect(moved?.[1]).toBe(999_000);
        expect(Number(brush.getAttribute("aria-valuenow"))).toBeCloseTo(
            799_000,
            3,
        );
        expect(into.current?.model.get("focused-point")).toBeNull();
        const press = (type: string, clientX: number) =>
            act(() => {
                brush.dispatchEvent(
                    Object.assign(new Event(type, { bubbles: true }), {
                        button: 0,
                        pointerId: 1,
                        clientX,
                        clientY: 100,
                    }),
                );
            });
        press("pointerdown", 900);
        press("pointermove", 800);
        expect(into.current?.engine.is("brushing")).toBe(true);
        expect(into.current?.engine.is("panning")).toBe(false);
        press("pointerup", 800);
        const [from, to] = into.current?.model.get("brush")?.ranges[0]
            ?.range ?? [0, 0];
        expect(from).toBeLessThan(799_000);
        expect(to - from).toBeCloseTo(200_000, 3);
    });

    it("the focusable body's highest value on a log axis keeps the range's ratio", () => {
        const into: Into = { current: null };
        const { container } = render(
            <Lines
                into={into}
                document={{
                    ...LINES,
                    axes: [
                        {
                            id: "x",
                            dimension: "x",
                            scale: "log",
                            extent: [1, 1000],
                        },
                        { id: "y", dimension: "y", scale: "linear" },
                    ],
                }}
                plot={<Chart.Brush focusable aria-label="Range" />}
            />,
        );
        act(() => {
            into.current?.model.run("brush.set", {
                ranges: [{ axisId: "x", range: [10, 100] }],
            });
        });
        const [brush] = part(container, "brush");
        if (!brush) throw new Error("no brush");
        // the body moves by ratio: its lower end goes as far as 1000 / 10
        expect(Number(brush.getAttribute("aria-valuemax"))).toBeCloseTo(100, 6);
        act(() => {
            fireEvent.keyDown(brush, { key: "End" });
        });
        const [from, to] = into.current?.model.get("brush")?.ranges[0]
            ?.range ?? [0, 0];
        expect(to).toBe(1000);
        expect(from).toBeCloseTo(100, 6);
        expect(Number(brush.getAttribute("aria-valuenow"))).toBeCloseTo(
            Number(brush.getAttribute("aria-valuemax")),
            6,
        );
    });

    it("a handle's keys move its end and never reach the plot", () => {
        const into: Into = { current: null };
        const { container } = render(<Lines into={into} plot={handles} />);
        act(() => {
            into.current?.model.run("brush.set", {
                ranges: [{ axisId: "x", range: [200_000, 400_000] }],
            });
        });
        const end = part(container, "brush-handle")[1] as Element;
        act(() => {
            fireEvent.keyDown(end, { key: "ArrowRight" });
        });
        const range = into.current?.model.get("brush")?.ranges[0]?.range;
        expect(range?.[0]).toBe(200_000);
        expect(range?.[1]).toBeGreaterThan(400_000);
        expect(Number(end.getAttribute("aria-valuenow"))).toBe(range?.[1]);
        // the plot's own arrow key would have focused a point
        expect(into.current?.model.get("focused-point")).toBeNull();
    });

    it("a handle's drag moves its end by brush.set, and is a brushing gesture", () => {
        const into: Into = { current: null };
        const { container } = render(<Lines into={into} plot={handles} />);
        act(() => {
            into.current?.model.run("brush.set", {
                ranges: [{ axisId: "x", range: [200_000, 400_000] }],
            });
        });
        const start = part(container, "brush-handle")[0] as Element;
        const press = (type: string, clientX: number) =>
            act(() => {
                start.dispatchEvent(
                    Object.assign(new Event(type, { bubbles: true }), {
                        button: 0,
                        pointerId: 1,
                        clientX,
                        clientY: 100,
                    }),
                );
            });
        press("pointerdown", 230);
        press("pointermove", 140);
        expect(part(container, "root")[0]?.hasAttribute("data-brushing")).toBe(
            true,
        );
        expect(start.hasAttribute("data-brushing")).toBe(true);
        press("pointerup", 140);
        expect(part(container, "root")[0]?.hasAttribute("data-brushing")).toBe(
            false,
        );
        const scale = into.current?.engine.get("view").axisBy.x?.scale;
        if (!scale || scale.kind === "band") throw new Error("no scale");
        const range = into.current?.model.get("brush")?.ranges[0]?.range;
        expect(range?.[0]).toBeCloseTo(scale.invert(140) as number, 3);
        expect(range?.[1]).toBe(400_000);
        // the plot did not pan for it
        expect(into.current?.model.get("viewport")).toEqual({});
    });

    it("draws a range on a band axis, in band places", () => {
        const into: Into = { current: null };
        const { container } = render(
            <Bars document={BARS} into={into} plot={handles} />,
        );
        act(() => {
            into.current?.model.run("brush.set", {
                ranges: [{ axisId: "x", range: [1, 2] }],
            });
        });
        const scale = into.current?.engine.get("view").axisBy.x?.scale;
        if (scale?.kind !== "band") throw new Error("no band");
        const [brush] = part(container, "brush");
        // the second band's step: from its start to the third band's
        expect(Number(brush?.getAttribute("x"))).toBeCloseTo(scale.position(1));
        expect(Number(brush?.getAttribute("width"))).toBeCloseTo(scale.step);
        expect(brush?.getAttribute("data-axis-id")).toBe("x");
        expect(part(container, "brush-handle")).toHaveLength(2);
    });
});

describe("typedChart", () => {
    it("is the same namespace, typed", () => {
        type Types = { seriesId: "a" | "b"; axisId: "x" | "y" };
        const Typed = typedChart<Types>();
        expect(Typed.Series).toBe(Chart.Series);
        expect(Typed.Root).toBe(Chart.Root);
        expect(Object.keys(Typed).sort()).toEqual(Object.keys(Chart).sort());
    });
});
