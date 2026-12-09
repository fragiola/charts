// The few-lines path (Issue #18): `Chart.Root` given rows and series writes the same document
// the composed path is given, keeps it across renders, follows other values in place, and the
// parts with no children draw the chart's structure with no word of the library's.
import { act, cleanup, render } from "@testing-library/react";
import type * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { chartFormat } from "../src/format.ts";
import {
    Chart,
    type ChartContextValue,
    type ChartSpec,
    createChartData,
    createDataTable,
    fillChartData,
    inferChart,
    type SeriesSpec,
    type ValidationIssue,
} from "../src/index.ts";
import { Capture, fakeHost } from "./fixtures/chart.tsx";

afterEach(cleanup);

type Into = { current: ChartContextValue | null };
const HOST = fakeHost();
const FORMAT = chartFormat({ locale: "en-US" });

const SALES = [
    { month: "Jan", revenue: 120, cost: 80 },
    { month: "Feb", revenue: 180, cost: 95 },
    { month: "Mar", revenue: 150, cost: 110 },
    { month: "Apr", revenue: 210, cost: 100 },
];
const LINE: readonly SeriesSpec[] = [
    { kind: "line", x: "month", y: "revenue" },
];

const part = (container: Element, name: string) => [
    ...container.querySelectorAll(`[data-charts-part="${name}"]`),
];

/** The minimal chart of the README: ten lines of JSX. */
function Sales(
    props: Partial<React.ComponentProps<typeof Chart.Root>> & { into?: Into },
) {
    const { into, children, ...rest } = props;
    return (
        <Chart.Root rows={SALES} series={LINE} host={HOST} {...rest}>
            <Chart.Plot aria-label="Revenue per month">
                <Chart.Gridlines axisId="y" />
                <Chart.Series />
                <Chart.Axis axisId="x" />
                <Chart.Axis axisId="y" />
                <Chart.Crosshair />
            </Chart.Plot>
            <Chart.Tooltip />
            {children}
            {into ? <Capture into={into} /> : null}
        </Chart.Root>
    );
}

describe("a line chart from an array of objects", () => {
    it("draws the line, the axes and their labels with no scale, tick or colour configuration", () => {
        const { container } = render(<Sales format={FORMAT} />);
        const [line] = part(container, "line");
        expect(line?.getAttribute("d")).toMatch(/^M/);
        const x = container.querySelector('[data-axis-id="x"]');
        const labels = [
            ...(x?.querySelectorAll('[data-charts-part="axis-tick-label"]') ??
                []),
        ].map((label) => label.textContent);
        expect(labels).toEqual(["Jan", "Feb", "Mar", "Apr"]);
        expect(
            x?.querySelectorAll('[data-charts-part="axis-line"]'),
        ).toHaveLength(1);
        const y = container.querySelector(
            '[data-charts-part="axis"][data-axis-id="y"]',
        );
        const values = [
            ...(y?.querySelectorAll('[data-charts-part="axis-tick-label"]') ??
                []),
        ].map((label) => label.textContent);
        expect(values.length).toBeGreaterThan(2);
        for (const value of values) expect(value).toMatch(/^\d+$/);
        expect(part(container, "gridline").length).toBe(values.length);
        // no class, no colour: the look is the app's CSS
        expect(container.querySelectorAll("[class], [stroke]")).toHaveLength(0);
    });

    it("puts each point in the middle of its month's band, where the tick is", () => {
        const into: Into = { current: null };
        render(<Sales into={into} />);
        const view = into.current?.engine.get("view");
        const [series] = view?.series ?? [];
        const ticks = view?.axisBy.x?.ticks ?? [];
        expect(ticks).toHaveLength(4);
        ticks.forEach((tick, index) => {
            expect(series?.points[index * 2]).toBeCloseTo(tick.position, 3);
        });
    });

    it("keeps room for the axes by default, and takes the app's insets", () => {
        const into: Into = { current: null };
        const { rerender } = render(<Sales into={into} />);
        expect(into.current?.engine.get("view").plot).toEqual({
            x: 48,
            y: 8,
            width: 1000 - 48 - 16,
            height: 400 - 8 - 28,
        });
        rerender(<Sales into={into} insets={{ start: 0, bottom: 0 }} />);
        expect(into.current?.engine.get("view").plot).toMatchObject({
            x: 0,
            height: 392,
        });
    });

    it("without a format renders the structure and no value", () => {
        const { container } = render(<Sales />);
        expect(part(container, "axis-tick-mark").length).toBeGreaterThan(5);
        expect(part(container, "axis-tick-label")).toHaveLength(0);
        expect(container.textContent).toBe("");
    });
});

describe("the simple path and the composed path", () => {
    const spec: ChartSpec = {
        series: [
            { kind: "bar", x: "month", y: "revenue" },
            { kind: "line", x: "month", y: "cost", yAxisId: "cost" },
        ],
        axes: { cost: { tickCount: 3 } },
        timeZone: "UTC",
    };

    it("produce the same document", () => {
        const into: Into = { current: null };
        render(
            <Sales
                into={into}
                series={spec.series}
                axes={spec.axes}
                timeZone="UTC"
            />,
        );
        const document = inferChart(spec, createDataTable(SALES));
        expect(into.current?.model.get("chart-json")).toEqual({
            ...document,
            // what a model adds to any document it loads
            ...Object.fromEntries(
                Object.entries(
                    into.current?.model.get("chart-json") ?? {},
                ).filter(([key]) => !(key in document)),
            ),
        });
        expect(into.current?.model.get("chart-state").axes).toEqual(
            document.axes,
        );
        expect(into.current?.model.get("chart-state").series).toEqual(
            document.series,
        );
    });

    it("draw the same chart with the same parts", () => {
        const table = createDataTable(SALES);
        const data = createChartData();
        fillChartData(data, spec, table);
        const parts = (
            <Chart.Plot>
                <Chart.Gridlines axisId="y" />
                <Chart.Series />
                <Chart.Axis axisId="x" />
                <Chart.Axis axisId="y" />
                <Chart.Axis axisId="cost" edge="end" />
            </Chart.Plot>
        );
        const insets = { top: 8, end: 40, bottom: 28, start: 48 };
        const simple = render(
            <Chart.Root
                rows={SALES}
                series={spec.series}
                axes={spec.axes}
                timeZone="UTC"
                insets={insets}
                host={HOST}
                format={FORMAT}
            >
                {parts}
            </Chart.Root>,
        );
        const drawn = (container: Element) =>
            container
                .querySelector('[data-charts-part="plot"]')
                ?.innerHTML.replace(/(id="|url\(#)[^")]+/g, "$1");
        const first = drawn(simple.container);
        simple.unmount();
        const composed = render(
            <Chart.Root
                document={inferChart(spec, table)}
                data={data}
                insets={insets}
                host={HOST}
                format={FORMAT}
            >
                {parts}
            </Chart.Root>,
        );
        expect(first).toContain('data-charts-part="bar"');
        expect(first).toContain('data-charts-part="line"');
        expect(drawn(composed.container)).toBe(first);
    });
});

describe("what Chart.Root follows of its rows", () => {
    it("keeps its chart for inline rows and series with the same content", () => {
        const into: Into = { current: null };
        const again = () => (
            <Sales
                into={into}
                rows={SALES.map((row) => ({ ...row }))}
                series={[{ kind: "line", x: "month", y: "revenue" }]}
                axes={{ y: { tickCount: 4 } }}
            />
        );
        const { rerender } = render(again());
        const first = into.current;
        const revision = first?.data.revision();
        act(() => {
            first?.model.run("viewport.zoom", { axisId: "x", domain: [1, 3] });
        });
        rerender(again());
        rerender(again());
        expect(into.current?.model).toBe(first?.model);
        expect(into.current?.engine).toBe(first?.engine);
        expect(into.current?.data).toBe(first?.data);
        expect(into.current?.model.is("viewport-zoomed")).toBe(true);
        // nothing was stored again for the same rows
        expect(first?.data.revision()).toBe(revision);
    });

    it("updates the chart in place for other values of the same series", () => {
        const into: Into = { current: null };
        const two: readonly SeriesSpec[] = [
            { kind: "line", x: "month", y: "revenue" },
            { kind: "line", x: "month", y: "cost" },
        ];
        const { rerender, container } = render(
            <Sales into={into} series={two} />,
        );
        const first = into.current;
        act(() => {
            first?.model.run("series.hide", { seriesId: "cost" });
        });
        const before = part(container, "line")[0]?.getAttribute("d");
        const grown = [
            ...SALES.map((row) => ({ ...row, revenue: row.revenue * 3 })),
            { month: "May", revenue: 900, cost: 10 },
        ];
        rerender(<Sales into={into} series={two} rows={grown} />);
        expect(into.current?.model).toBe(first?.model);
        expect(into.current?.data).toBe(first?.data);
        expect(first?.model.is("series-hidden", { seriesId: "cost" })).toBe(
            true,
        );
        expect(first?.data.get("revenue")?.length).toBe(5);
        const state = first?.model.get("chart-state");
        expect(state?.axes[0]?.categories).toHaveLength(5);
        expect(state?.axes[1]?.extent).toEqual(
            inferChart({ series: two }, createDataTable(grown)).axes[1]?.extent,
        );
        expect(part(container, "line")[0]?.getAttribute("d")).not.toBe(before);
    });

    it("is a new chart for other series", () => {
        const into: Into = { current: null };
        const { rerender, container } = render(<Sales into={into} />);
        const first = into.current;
        rerender(
            <Sales
                into={into}
                series={[{ kind: "bar", x: "month", y: "cost" }]}
            />,
        );
        expect(into.current?.model).not.toBe(first?.model);
        expect(part(container, "line")).toHaveLength(0);
        expect(part(container, "bar")).toHaveLength(4);
    });

    it("keeps the zoom inside the extent of the rows that replace the others", () => {
        const into: Into = { current: null };
        const { rerender, container } = render(<Sales into={into} />);
        act(() => {
            into.current?.model.run("viewport.zoom", {
                axisId: "x",
                domain: [2, 4],
            });
        });
        expect(into.current?.model.get("viewport")).toEqual({ x: [2, 4] });
        // March and April are gone: a zoom on them would show a plot with nothing in it
        rerender(<Sales into={into} rows={SALES.slice(0, 3)} />);
        const [from, to] = into.current?.engine.get("view").axisBy.x
            ?.domain ?? [0, 0];
        expect(from).toBeGreaterThanOrEqual(0);
        expect(to).toBeLessThanOrEqual(3);
        expect(part(container, "line")[0]?.getAttribute("d")).toMatch(/^M/);
        // a zoom that is still inside stays as it was
        act(() => {
            into.current?.model.run("viewport.zoom", {
                axisId: "x",
                domain: [0, 2],
            });
        });
        rerender(
            <Sales
                into={into}
                rows={SALES.slice(0, 3).map((row) => ({ ...row, revenue: 1 }))}
            />,
        );
        expect(into.current?.model.get("viewport")).toEqual({ x: [0, 2] });
    });

    it("follows what `axes` sets, and what it sets no more", () => {
        const into: Into = { current: null };
        const { rerender } = render(
            <Sales into={into} axes={{ y: { tickCount: 3, minSpan: 5 } }} />,
        );
        const first = into.current?.model;
        const y = () =>
            into.current?.model
                .get("chart-state")
                .axes.find((axis) => axis.id === "y");
        expect(y()).toMatchObject({ tickCount: 3, minSpan: 5 });
        rerender(<Sales into={into} axes={{ y: { tickCount: 6 } }} />);
        expect(into.current?.model).toBe(first);
        expect(y()?.tickCount).toBe(6);
        expect(Object.keys(y() ?? {})).not.toContain("minSpan");
        rerender(<Sales into={into} />);
        expect(into.current?.model).toBe(first);
        expect(Object.keys(y() ?? {})).not.toContain("tickCount");
    });

    it("takes columns, and a table the app typed", () => {
        const into: Into = { current: null };
        const columns = {
            day: ["2026-01-05", "2026-01-06", "2026-01-07"],
            visits: new Float64Array([3, 9, 6]),
        };
        const series: readonly SeriesSpec[] = [
            { kind: "area", x: "day", y: "visits" },
        ];
        const { container, rerender } = render(
            <Sales
                into={into}
                rows={undefined}
                columns={columns}
                series={series}
            />,
        );
        // strings are categories by default
        expect(into.current?.model.get("axis-by", { id: "x" })?.scale).toBe(
            "band",
        );
        expect(part(container, "area")).toHaveLength(1);
        const table = createDataTable(columns, { types: { day: "time" } });
        rerender(
            <Sales
                into={into}
                rows={undefined}
                table={table}
                series={series}
                timeZone="UTC"
            />,
        );
        expect(into.current?.model.get("axis-by", { id: "x" })).toMatchObject({
            scale: "time",
            extent: [Date.UTC(2026, 0, 5), Date.UTC(2026, 0, 7)],
        });
        expect(part(container, "area")).toHaveLength(1);
    });

    it("a document or a model wins over rows", () => {
        const into: Into = { current: null };
        render(
            <Sales
                into={into}
                document={{ version: 1, axes: [], series: [] }}
                data={createChartData()}
            />,
        );
        expect(into.current?.model.get("chart-state").series).toEqual([]);
    });
});

describe("rows that draw nothing", () => {
    it("no rows yet is an empty chart, and the rows that come are drawn", () => {
        const into: Into = { current: null };
        const onIssues = vi.fn();
        const empty = <Chart.Empty>Nothing yet</Chart.Empty>;
        const { container, rerender } = render(
            <Sales into={into} rows={[]} onIssues={onIssues}>
                {empty}
            </Sales>,
        );
        expect(part(container, "empty")).toHaveLength(1);
        expect(part(container, "line")).toHaveLength(0);
        expect(part(container, "root")[0]?.hasAttribute("data-invalid")).toBe(
            false,
        );
        rerender(
            <Sales into={into} onIssues={onIssues}>
                {empty}
            </Sales>,
        );
        expect(part(container, "empty")).toHaveLength(0);
        expect(part(container, "line")).toHaveLength(1);
        expect(onIssues).not.toHaveBeenCalled();
    });

    it("rows the series cannot read are issues, never thrown", () => {
        const issues: (readonly ValidationIssue[])[] = [];
        const onIssues = (found: readonly ValidationIssue[]) => {
            issues.push(found);
        };
        const { container, rerender } = render(
            <Sales
                series={[{ kind: "line", x: "month", y: "profit" }]}
                onIssues={onIssues}
            />,
        );
        expect(issues).toEqual([
            [{ path: "/series/0/y", message: 'names no field ("profit")' }],
        ]);
        const [root] = part(container, "root");
        expect(root?.hasAttribute("data-invalid")).toBe(true);
        expect(part(container, "line")).toHaveLength(0);
        // other rows with the same mistake: the issues did not change
        rerender(
            <Sales
                series={[{ kind: "line", x: "month", y: "profit" }]}
                rows={[...SALES, { month: "May", revenue: 90, cost: 70 }]}
                onIssues={onIssues}
            />,
        );
        expect(issues).toHaveLength(1);
        rerender(<Sales onIssues={onIssues} />);
        expect(issues[1]).toEqual([]);
        expect(root?.hasAttribute("data-invalid")).toBe(false);
        expect(part(container, "line")).toHaveLength(1);
    });
});

describe("the root's size", () => {
    it("is its container's width with an aspect, or the size given", () => {
        const { container, rerender } = render(<Sales aspect={2} />);
        const [root] = part(container, "root") as HTMLElement[];
        expect(root?.style.aspectRatio).toMatch(/^2( \/ 1)?$/);
        expect(root?.style.width).toBe("");
        rerender(<Sales width={480} height="20rem" />);
        expect(root?.style.aspectRatio).toBe("");
        expect(root?.style.width).toBe("480px");
        expect(root?.style.height).toBe("20rem");
        rerender(<Sales />);
        expect(root?.getAttribute("style")).toBe("position: relative;");
    });
});

describe("the parts with no children", () => {
    const MIXED: readonly SeriesSpec[] = [
        { kind: "bar", x: "month", y: "revenue" },
        { kind: "area", x: "month", y: "cost" },
        { kind: "scatter", x: "month", y: "cost", id: "dots" },
    ];

    it("Chart.Series draws each series by the bare part of its kind", () => {
        const { container } = render(<Sales series={MIXED} />);
        const kinds = part(container, "series").map((series) => [
            series.getAttribute("data-series-id"),
            [...series.children].map((child) =>
                child.getAttribute("data-charts-part"),
            ),
        ]);
        expect(kinds).toEqual([
            ["revenue", ["bar", "bar", "bar", "bar"]],
            ["cost", ["area", "line"]],
            ["dots", ["point", "point", "point", "point"]],
        ]);
    });

    it("Chart.Legend lists a toggle per series, named by the series' id", () => {
        const into: Into = { current: null };
        const { container, getByRole } = render(
            <Sales into={into} series={MIXED}>
                <Chart.Legend />
            </Sales>,
        );
        const items = part(container, "legend-item");
        expect(items.map((item) => item.textContent)).toEqual([
            "revenue",
            "cost",
            "dots",
        ]);
        for (const item of items) {
            const [marker] = item.querySelectorAll(
                '[data-charts-part="legend-marker"]',
            );
            expect(marker?.getAttribute("aria-hidden")).toBe("true");
            expect(marker?.textContent).toBe("");
        }
        expect(items[1]?.getAttribute("data-series-index")).toBe("2");
        act(() => {
            (getByRole("button", { name: "cost" }) as HTMLElement).click();
        });
        expect(
            into.current?.model.is("series-hidden", { seriesId: "cost" }),
        ).toBe(true);
    });

    it("Chart.Tooltip writes the place and each point's value with the root's format", () => {
        const into: Into = { current: null };
        const two: readonly SeriesSpec[] = [
            { kind: "bar", x: "month", y: "revenue" },
            { kind: "line", x: "month", y: "cost" },
        ];
        const { container, rerender } = render(
            <Sales into={into} series={two} format={FORMAT}>
                <Chart.Tooltip scope="axis" data-testid="all" />
            </Sales>,
        );
        const bar = into.current?.engine
            .get("view")
            .series[0]?.bars.find((entry) => entry.index === 1);
        if (!bar) throw new Error("a bar");
        act(() => {
            into.current?.engine.run("hover-at", {
                x: bar.x + bar.width / 2,
                y: bar.y + bar.height / 2,
            });
        });
        const [single, all] = part(container, "tooltip");
        expect(
            [...(single?.children ?? [])].map((child) => [
                child.getAttribute("data-charts-part"),
                child.textContent,
            ]),
        ).toEqual([
            ["tooltip-title", "Feb"],
            ["tooltip-item", "revenue180"],
        ]);
        expect(
            [...(all?.children ?? [])].map((child) => child.textContent),
        ).toEqual(["Feb", "revenue180", "cost95"]);
        const [, , cost] = [...(all?.children ?? [])];
        expect(cost?.getAttribute("data-series-id")).toBe("cost");
        expect(cost?.getAttribute("data-series-index")).toBe("2");
        expect(cost?.hasAttribute("data-target")).toBe(false);
        expect(
            [...(cost?.children ?? [])].map((child) =>
                child.getAttribute("data-charts-part"),
            ),
        ).toEqual(["tooltip-marker", "tooltip-label", "tooltip-value"]);
        // without a format: the structure and the ids, no value
        rerender(
            <Sales into={into} series={two}>
                <Chart.Tooltip scope="axis" />
            </Sales>,
        );
        act(() => {
            into.current?.engine.run("hover-at", {
                x: bar.x + bar.width / 2,
                y: bar.y + bar.height / 2,
            });
        });
        expect(part(container, "tooltip")[1]?.textContent).toBe("revenuecost");
        expect(part(container, "tooltip-value")).toHaveLength(0);
    });

    it("a horizontal bar's tooltip reads its category on y and its value on x", () => {
        const into: Into = { current: null };
        const { container } = render(
            <Sales
                into={into}
                series={[{ kind: "bar", x: "revenue", y: "month" }]}
                format={FORMAT}
            />,
        );
        const bar = into.current?.engine
            .get("view")
            .series[0]?.bars.find((entry) => entry.index === 2);
        if (!bar) throw new Error("a bar");
        act(() => {
            into.current?.engine.run("hover-at", {
                x: bar.x + bar.width / 2,
                y: bar.y + bar.height / 2,
            });
        });
        expect(
            [...(part(container, "tooltip")[0]?.children ?? [])].map(
                (child) => child.textContent,
            ),
        ).toEqual(["Mar", "revenue150"]);
    });
});
