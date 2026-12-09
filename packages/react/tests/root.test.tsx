// The root's props as commands, what it follows, the external ref and the selector hook
// (Issue #17), and what a hover, a zoom or a selection re-renders: only the parts that show it.
import { act, cleanup, render } from "@testing-library/react";
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
    type BarRect,
    Chart,
    type ChartContextValue,
    type ChartDocument,
    type ChartState,
    createChartData,
    createChartModel,
    dataExtentOf,
    type SeriesDescriptor,
    type SeriesView,
    type Tick,
    useChartRef,
    useChartSelector,
} from "../src/index.ts";
import {
    BARS,
    Capture,
    createData,
    fakeHost,
    LINES,
} from "./fixtures/chart.tsx";

afterEach(cleanup);

type Into = { current: ChartContextValue | null };
const line = () => <Chart.Line />;
const HOST = fakeHost();
const DATA = createData();

function Root(
    props: Partial<React.ComponentProps<typeof Chart.Root>> & { into?: Into },
) {
    const { into, children, ...rest } = props;
    return (
        <Chart.Root document={LINES} data={DATA} host={HOST} {...rest}>
            <Chart.Plot>
                <Chart.Series>{line}</Chart.Series>
            </Chart.Plot>
            {children}
            {into ? <Capture into={into} /> : null}
        </Chart.Root>
    );
}

const ONE: ChartDocument = { ...LINES, series: LINES.series.slice(0, 1) };

describe("what Chart.Root follows", () => {
    it("keeps its chart for the same document, and for another object with the same content", () => {
        const into: Into = { current: null };
        const { rerender, container } = render(<Root into={into} />);
        const first = into.current;
        act(() => {
            first?.model.run("viewport.zoom", {
                axisId: "x",
                domain: [0, 500_000],
            });
        });
        rerender(<Root into={into} />);
        expect(into.current).toBe(first);
        // an inline literal on every render is the same chart: its zoom stays
        rerender(<Root into={into} document={structuredClone(LINES)} />);
        rerender(<Root into={into} document={structuredClone(LINES)} />);
        expect(into.current?.model).toBe(first?.model);
        expect(into.current?.engine).toBe(first?.engine);
        expect(into.current?.model.is("viewport-zoomed")).toBe(true);
        expect(
            container.querySelectorAll('[data-charts-part="line"]'),
        ).toHaveLength(2);
    });

    it("loads a document with another content as a new chart, at the same size", () => {
        const into: Into = { current: null };
        const { rerender, container } = render(<Root into={into} />);
        const first = into.current;
        act(() => {
            first?.model.run("viewport.zoom", {
                axisId: "x",
                domain: [0, 500_000],
            });
        });
        const stringify = vi.spyOn(JSON, "stringify");
        rerender(<Root into={into} document={ONE} />);
        expect(into.current?.model).not.toBe(first?.model);
        expect(into.current?.engine).not.toBe(first?.engine);
        // the new document's state: no zoom, one series
        expect(into.current?.model.is("viewport-zoomed")).toBe(false);
        const lines = container.querySelectorAll('[data-charts-part="line"]');
        expect(lines).toHaveLength(1);
        expect(lines[0]?.getAttribute("d")).toMatch(/^M/);
        expect(into.current?.engine.get("view").width).toBe(1000);
        expect(
            container
                .querySelector('[data-charts-part="root"]')
                ?.hasAttribute("data-zoomed"),
        ).toBe(false);
        // the content was compared once, for the new object; the same object costs nothing
        const compared = () =>
            stringify.mock.calls.filter(([value]) => value === ONE).length;
        expect(compared()).toBe(1);
        rerender(<Root into={into} document={ONE} />);
        rerender(<Root into={into} document={ONE} />);
        expect(compared()).toBe(1);
        stringify.mockRestore();
    });

    it("follows another model and another data store; a given model wins over the document", () => {
        const into: Into = { current: null };
        const model = createChartModel(ONE, { extentOf: dataExtentOf(DATA) });
        const { rerender, container } = render(
            <Root into={into} model={model} />,
        );
        expect(into.current?.model).toBe(model);
        expect(
            container.querySelectorAll('[data-charts-part="line"]'),
        ).toHaveLength(1);
        const other = createChartModel(LINES, {
            extentOf: dataExtentOf(DATA),
        });
        rerender(<Root into={into} model={other} />);
        expect(into.current?.model).toBe(other);
        expect(
            container.querySelectorAll('[data-charts-part="line"]'),
        ).toHaveLength(2);
        const engine = into.current?.engine;
        const data = createChartData();
        rerender(<Root into={into} model={other} data={data} />);
        expect(into.current?.model).toBe(other);
        expect(into.current?.data).toBe(data);
        expect(into.current?.engine).not.toBe(engine);
        // the new store has no values: nothing is drawn
        expect(
            container
                .querySelector('[data-charts-part="line"]')
                ?.getAttribute("d"),
        ).toBe("");
    });

    it("follows the gesture options with a new engine over the same model", () => {
        const into: Into = { current: null };
        const { rerender } = render(<Root into={into} />);
        const first = into.current;
        rerender(<Root into={into} brushAxisIds={["x"]} />);
        const second = into.current;
        expect(second?.model).toBe(first?.model);
        expect(second?.engine).not.toBe(first?.engine);
        // by value: an inline array on every render is the same option
        rerender(<Root into={into} brushAxisIds={["x"]} />);
        expect(into.current).toBe(second);
        rerender(<Root into={into} brushAxisIds={["x", "y"]} />);
        expect(into.current?.engine).not.toBe(second?.engine);
        const third = into.current;
        rerender(
            <Root into={into} brushAxisIds={["x", "y"]} dragAction="brush" />,
        );
        expect(into.current?.engine).not.toBe(third?.engine);
        expect(into.current?.model).toBe(first?.model);
        expect(into.current?.engine.get("view").width).toBe(1000);
    });

    it("keeps the hover and the plot's focus across a new engine", () => {
        const into: Into = { current: null };
        const { rerender, container } = render(
            <Root into={into}>
                <Chart.Tooltip>{() => null}</Chart.Tooltip>
            </Root>,
        );
        const plot = container.querySelector<SVGElement>(
            '[data-charts-part="plot"]',
        );
        act(() => {
            plot?.focus();
            into.current?.engine.run("hover-at", { x: 500, y: 190 });
        });
        const hovered = into.current?.engine.get("hover")?.target;
        expect(hovered).not.toBeNull();
        expect(plot?.hasAttribute("data-focused")).toBe(true);
        const first = into.current?.engine;
        // the pointer and the focus are where they were: only a gesture option changed
        rerender(
            <Root into={into} dragAction="brush">
                <Chart.Tooltip>{() => null}</Chart.Tooltip>
            </Root>,
        );
        expect(into.current?.engine).not.toBe(first);
        expect(into.current?.engine.get("hover")?.target).toMatchObject({
            seriesId: hovered?.seriesId,
            index: hovered?.index,
        });
        expect(
            container.querySelector('[data-charts-part="tooltip"]'),
        ).not.toBeNull();
        expect(into.current?.engine.is("focused")).toBe(true);
        expect(plot?.hasAttribute("data-focused")).toBe(true);
    });
});

describe("controlled and uncontrolled props are commands", () => {
    it("seeds a model the root creates from the default props", () => {
        const into: Into = { current: null };
        render(
            <Root
                into={into}
                defaultViewport={{ x: [0, 500_000] }}
                defaultHiddenSeries={["b"]}
                defaultSelection={[{ seriesId: "a", index: 3 }]}
                defaultBrush={{ ranges: [{ axisId: "x", range: [10, 20] }] }}
            />,
        );
        const model = into.current?.model;
        expect(model?.get("viewport")).toEqual({ x: [0, 500_000] });
        expect(model?.is("series-hidden", { seriesId: "b" })).toBe(true);
        expect(model?.get("selection")).toEqual([{ seriesId: "a", index: 3 }]);
        expect(model?.get("brush")?.ranges[0]?.range).toEqual([10, 20]);
    });

    it("leaves a model the app gives as it is: the defaults are for the root's own", () => {
        const model = createChartModel(LINES, {
            extentOf: dataExtentOf(DATA),
        });
        render(<Root model={model} defaultViewport={{ x: [0, 500_000] }} />);
        expect(model.get("viewport")).toEqual({});
    });

    it("applies a controlled brush and focused point, and reports their changes", () => {
        const into: Into = { current: null };
        const onBrushChange = vi.fn();
        const onFocusedPointChange = vi.fn();
        const props = { into, onBrushChange, onFocusedPointChange };
        const { rerender } = render(
            <Root
                {...props}
                brush={{ ranges: [{ axisId: "x", range: [400_000, 200_000] }] }}
                focusedPoint={{ seriesId: "a", index: 5 }}
            />,
        );
        const model = into.current?.model;
        // the model keeps a range ascending
        expect(model?.get("brush")?.ranges[0]?.range).toEqual([
            200_000, 400_000,
        ]);
        expect(model?.get("focused-point")).toEqual({
            seriesId: "a",
            index: 5,
        });
        const commits: string[] = [];
        model?.subscribe((event) => commits.push(event.command));
        // the same values in new objects run no command
        rerender(
            <Root
                {...props}
                brush={{ ranges: [{ axisId: "x", range: [400_000, 200_000] }] }}
                focusedPoint={{ seriesId: "a", index: 5 }}
            />,
        );
        expect(commits).toEqual([]);
        rerender(<Root {...props} brush={null} focusedPoint={null} />);
        expect(commits).toEqual(["brush.clear", "point.blur"]);
        expect(model?.get("brush")).toBeNull();
        expect(onBrushChange).toHaveBeenLastCalledWith(
            null,
            expect.objectContaining({ command: "brush.clear" }),
        );
        expect(onFocusedPointChange).toHaveBeenLastCalledWith(
            null,
            expect.objectContaining({ command: "point.blur" }),
        );
        // a command of the app's own is reported too
        act(() => {
            model?.run("point.focus", { seriesId: "b", index: 1 });
        });
        expect(onFocusedPointChange).toHaveBeenLastCalledWith(
            { seriesId: "b", index: 1 },
            expect.anything(),
        );
    });
});

const zoomed = (state: ChartState) => Object.keys(state.viewport).length > 0;

const seen: boolean[] = [];
function Inside() {
    seen.push(useChartSelector(zoomed));
    return null;
}

function Toolbar(props: {
    chart: ReturnType<typeof useChartRef>;
    counts: { toolbar: number };
}) {
    props.counts.toolbar++;
    const isZoomed = useChartSelector(zoomed, { chart: props.chart });
    return (
        <button
            type="button"
            data-testid="reset"
            data-ready={props.chart.current ? "" : undefined}
            disabled={!isZoomed}
            onClick={() => props.chart.current?.model.run("viewport.reset", {})}
        />
    );
}

const held: { handle?: ReturnType<typeof useChartRef> } = {};
function Page(props: { counts: { toolbar: number }; chart?: boolean }) {
    const chart = useChartRef();
    // the same handle for the page's life
    if (held.handle && held.handle !== chart) throw new Error("a new handle");
    held.handle = chart;
    return (
        <>
            <Toolbar chart={chart} counts={props.counts} />
            {props.chart === false ? null : <Root chartRef={chart} />}
        </>
    );
}

describe("useChartRef and useChartSelector", () => {
    it("gives a control outside the root the chart, and the slice it selects", () => {
        const counts = { toolbar: 0 };
        held.handle = undefined;
        const { getByTestId, rerender } = render(<Page counts={counts} />);
        const button = getByTestId("reset") as HTMLButtonElement;
        // the chart mounted: the handle's owner rendered again with it
        expect(button.hasAttribute("data-ready")).toBe(true);
        expect(button.disabled).toBe(true);
        const settled = counts.toolbar;
        act(() => {
            held.handle?.current?.model.run("selection.set", {
                points: [{ seriesId: "a", index: 1 }],
            });
        });
        // a commit that leaves the selected slice alone renders nothing
        expect(counts.toolbar).toBe(settled);
        act(() => {
            held.handle?.current?.model.run("viewport.zoom", {
                axisId: "x",
                domain: [0, 500_000],
            });
        });
        expect(button.disabled).toBe(false);
        expect(counts.toolbar).toBe(settled + 1);
        act(() => {
            button.click();
        });
        expect(button.disabled).toBe(true);
        // the chart gone: the handle is empty again
        rerender(<Page counts={counts} chart={false} />);
        expect(
            (held as { handle?: { current: unknown } }).handle?.current,
        ).toBeNull();
        expect(button.hasAttribute("data-ready")).toBe(false);
        expect(button.disabled).toBe(true);
    });

    it("also takes a ref object and a callback ref", () => {
        const object = React.createRef<ChartContextValue>();
        const callback = vi.fn();
        const first = render(<Root chartRef={object} />);
        expect(object.current?.model.get("chart-state").series).toHaveLength(2);
        first.unmount();
        expect(object.current).toBeNull();
        const second = render(<Root chartRef={callback} />);
        expect(callback.mock.calls[0]?.[0].engine).toBeDefined();
        second.unmount();
        expect(callback).toHaveBeenLastCalledWith(null);
    });

    it("inside the root, selects from the enclosing chart; outside, it says so", () => {
        seen.length = 0;
        const into: Into = { current: null };
        render(
            <Root into={into}>
                <Inside />
            </Root>,
        );
        act(() => {
            into.current?.engine.run("hover-at", { x: 300, y: 100 });
            into.current?.model.run("series.hide", { seriesId: "b" });
        });
        expect(seen).toEqual([false]);
        act(() => {
            into.current?.model.run("viewport.zoom", {
                axisId: "x",
                domain: [0, 500_000],
            });
        });
        expect(seen).toEqual([false, true]);
        const error = vi.spyOn(console, "error").mockImplementation(() => {});
        expect(() => render(<Inside />)).toThrow(/inside <Chart.Root>/);
        error.mockRestore();
    });
});

describe("render counts: only the parts that show a change render", () => {
    it("a hover re-renders the two bars it leaves and enters, and nothing else", () => {
        const counts = {
            bars: new Map<string, number>(),
            series: 0,
            tick: 0,
            legend: 0,
            gridline: 0,
            brush: 0,
        };
        const bar = (rect: BarRect) => (
            <Chart.Bar
                bar={rect}
                className={() => {
                    const key = `${rect.seriesId}:${rect.index}`;
                    counts.bars.set(key, (counts.bars.get(key) ?? 0) + 1);
                    return undefined;
                }}
            />
        );
        const drawBars = (_series: SeriesView) => {
            counts.series++;
            return <Chart.Bars>{bar}</Chart.Bars>;
        };
        const tick = (value: Tick) => {
            counts.tick++;
            return <Chart.AxisTick tick={value} />;
        };
        const item = (series: SeriesDescriptor) => {
            counts.legend++;
            return <Chart.LegendItem seriesId={series.id} />;
        };
        const into: Into = { current: null };
        render(
            <Chart.Root document={BARS} data={DATA} host={HOST}>
                <Chart.Plot>
                    <Chart.Gridlines
                        axisId="y"
                        lineClassName={() => {
                            counts.gridline++;
                            return undefined;
                        }}
                    />
                    <Chart.Series>{drawBars}</Chart.Series>
                    <Chart.Axis axisId="x">
                        <Chart.AxisLine />
                        <Chart.AxisTicks>{tick}</Chart.AxisTicks>
                    </Chart.Axis>
                    <Chart.Brush
                        className={() => {
                            counts.brush++;
                            return undefined;
                        }}
                    />
                </Chart.Plot>
                <Chart.Legend>{item}</Chart.Legend>
                <Chart.Empty />
                <Capture into={into} />
            </Chart.Root>,
        );
        act(() => {
            into.current?.model.run("brush.set", {
                ranges: [{ axisId: "x", range: [0, 1] }],
            });
        });
        const view = into.current?.engine.get("view");
        const first = view?.series[0]?.bars[0] as BarRect;
        const second = view?.series[1]?.bars[2] as BarRect;
        const over = (rect: BarRect) =>
            act(() => {
                into.current?.engine.run("hover-at", {
                    x: rect.x + rect.width / 2,
                    y: rect.y + rect.height / 2,
                });
            });
        over(first);
        const settled = structuredClone({
            ...counts,
            bars: [...counts.bars],
        });
        over(second);
        const changed = [...counts.bars]
            .filter(([key, count]) => count !== new Map(settled.bars).get(key))
            .map(([key]) => key);
        expect(changed.sort()).toEqual(["p:0", "q:2"]);
        expect(counts.series).toBe(settled.series);
        expect(counts.tick).toBe(settled.tick);
        expect(counts.legend).toBe(settled.legend);
        expect(counts.gridline).toBe(settled.gridline);
        expect(counts.brush).toBe(settled.brush);
        // a move inside the same bar changes no bar
        const before = [...counts.bars].map(([, count]) => count).join();
        act(() => {
            into.current?.engine.run("hover-at", {
                x: second.x + second.width / 2 + 1,
                y: second.y + second.height / 2 + 1,
            });
        });
        expect([...counts.bars].map(([, count]) => count).join()).toBe(before);
    });

    it("a hover re-renders the crosshair, its lines and markers and the tooltip; a selection none of them", () => {
        const counts = {
            line: 0,
            crosshair: 0,
            marker: 0,
            tooltip: 0,
            tick: 0,
        };
        const draw = () => {
            counts.line++;
            return <Chart.Line />;
        };
        const tick = (value: Tick) => {
            counts.tick++;
            return (
                <Chart.AxisTick tick={value}>
                    <Chart.AxisTickMark />
                    <Chart.AxisTickLabel />
                </Chart.AxisTick>
            );
        };
        const into: Into = { current: null };
        render(
            <Chart.Root document={LINES} data={DATA} host={HOST}>
                <Chart.Plot>
                    <Chart.Series>{draw}</Chart.Series>
                    <Chart.Axis axisId="x">
                        <Chart.AxisTicks>{tick}</Chart.AxisTicks>
                    </Chart.Axis>
                    <Chart.Crosshair scope="axis">
                        {(state) => {
                            counts.crosshair++;
                            return state.points.map((point) => (
                                <Chart.CrosshairMarker
                                    key={point.seriesId}
                                    point={point}
                                    className={() => {
                                        counts.marker++;
                                        return undefined;
                                    }}
                                />
                            ));
                        }}
                    </Chart.Crosshair>
                </Chart.Plot>
                <Chart.Tooltip scope="axis">
                    {() => {
                        counts.tooltip++;
                        return null;
                    }}
                </Chart.Tooltip>
                <Capture into={into} />
            </Chart.Root>,
        );
        act(() => {
            into.current?.engine.run("hover-at", { x: 300, y: 100 });
        });
        const settled = { ...counts };
        act(() => {
            into.current?.engine.run("hover-at", { x: 500, y: 150 });
        });
        expect(counts.line).toBe(settled.line);
        expect(counts.tick).toBe(settled.tick);
        expect(counts.crosshair).toBe(settled.crosshair + 1);
        expect(counts.marker).toBe(settled.marker + 2);
        expect(counts.tooltip).toBe(settled.tooltip + 1);
        const hovered = { ...counts };
        act(() => {
            into.current?.model.run("selection.set", {
                points: [{ seriesId: "a", index: 2 }],
            });
        });
        // the selection is shown by no crosshair, tooltip or tick
        expect(counts.crosshair).toBe(hovered.crosshair);
        expect(counts.marker).toBe(hovered.marker);
        expect(counts.tooltip).toBe(hovered.tooltip);
        expect(counts.tick).toBe(hovered.tick);
    });

    it("a brush re-renders the brush and its handles, not the series or the ticks", () => {
        const counts = { line: 0, tick: 0, brush: 0, handle: 0 };
        const draw = () => {
            counts.line++;
            return <Chart.Line />;
        };
        const tick = (value: Tick) => {
            counts.tick++;
            return <Chart.AxisTick tick={value} />;
        };
        const into: Into = { current: null };
        render(
            <Chart.Root document={LINES} data={DATA} host={HOST}>
                <Chart.Plot>
                    <Chart.Series>{draw}</Chart.Series>
                    <Chart.Axis axisId="x">
                        <Chart.AxisTicks>{tick}</Chart.AxisTicks>
                    </Chart.Axis>
                    <Chart.Brush
                        className={() => {
                            counts.brush++;
                            return undefined;
                        }}
                    />
                    <Chart.BrushHandle
                        edge="end"
                        className={() => {
                            counts.handle++;
                            return undefined;
                        }}
                    />
                </Chart.Plot>
                <Capture into={into} />
            </Chart.Root>,
        );
        const settled = { ...counts };
        act(() => {
            into.current?.model.run("brush.set", {
                ranges: [{ axisId: "x", range: [100_000, 200_000] }],
            });
        });
        act(() => {
            into.current?.model.run("brush.set", {
                ranges: [{ axisId: "x", range: [100_000, 300_000] }],
            });
        });
        expect(counts.brush).toBe(settled.brush + 2);
        expect(counts.handle).toBe(settled.handle + 2);
        expect(counts.line).toBe(settled.line);
        expect(counts.tick).toBe(settled.tick);
    });
});
