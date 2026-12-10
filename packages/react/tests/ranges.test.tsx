// Two-field series in the React parts (Epic #62, Issue #57): floating bars with `base`, `fields`
// and `data-decreasing`, an area's lower edge as `Chart.Line edge="base"`, the base as a second
// tooltip value, and a data table column per field.
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { chartFormat } from "../src/format.ts";
import {
    Chart,
    type ChartBarState,
    type ChartContextValue,
    type SeriesSpec,
    waterfallColumns,
} from "../src/index.ts";
import { Capture, fakeHost } from "./fixtures/chart.tsx";

afterEach(cleanup);

type Into = { current: ChartContextValue | null };
const HOST = fakeHost();
const FORMAT = chartFormat({ locale: "en-US" });

const TEMPERATURES = [
    { month: "Jan", low: 2, high: 9 },
    { month: "Feb", low: 3, high: 11 },
    { month: "Mar", low: 6, high: 4 },
];
const RANGE_BARS: readonly SeriesSpec[] = [
    { kind: "bar", x: "month", y: "high", base: "low" },
];

const part = (container: Element, name: string) => [
    ...container.querySelectorAll(`[data-charts-part="${name}"]`),
];

describe("floating bars", () => {
    it("carry their base and fields in the state, and data-decreasing below their base", () => {
        const states: ChartBarState[] = [];
        const { container } = render(
            <Chart.Root rows={TEMPERATURES} series={RANGE_BARS} host={HOST}>
                <Chart.Plot>
                    <Chart.Series>
                        {() => (
                            <Chart.Bars>
                                {(bar) => (
                                    <Chart.Bar
                                        key={bar.index}
                                        bar={bar}
                                        className={(state) => {
                                            states.push(state);
                                            return "";
                                        }}
                                    />
                                )}
                            </Chart.Bars>
                        )}
                    </Chart.Series>
                </Chart.Plot>
            </Chart.Root>,
        );
        const bars = part(container, "bar");
        expect(bars.map((bar) => bar.hasAttribute("data-decreasing"))).toEqual([
            false,
            false,
            true,
        ]);
        const last = states.filter((state) => state.bar.index === 2).at(-1);
        expect(last).toMatchObject({
            base: 6,
            decreasing: true,
            fields: { base: 6 },
        });
    });

    it("the default tooltip writes the base in a second value, with data-field and no other text", () => {
        const into: Into = { current: null };
        const { container } = render(
            <Chart.Root
                rows={TEMPERATURES}
                series={RANGE_BARS}
                host={HOST}
                format={FORMAT}
            >
                <Chart.Plot>
                    <Chart.Series />
                </Chart.Plot>
                <Chart.Tooltip />
                <Capture into={into} />
            </Chart.Root>,
        );
        const bar = into.current?.engine.get("view").series[0]?.bars[1];
        if (!bar) throw new Error("a bar");
        act(() => {
            into.current?.engine.run("hover-at", {
                x: bar.x + bar.width / 2,
                y: bar.y + bar.height / 2,
            });
        });
        const [item] = part(container, "tooltip-item");
        expect(
            [...(item?.children ?? [])].map((child) => [
                child.getAttribute("data-charts-part"),
                child.getAttribute("data-field"),
                child.textContent,
            ]),
        ).toEqual([
            ["tooltip-marker", null, ""],
            ["tooltip-label", null, "high"],
            ["tooltip-value", null, "11"],
            ["tooltip-value", "base", "3"],
        ]);
    });

    it("a waterfall's columns are floating bars: a negative step is decreasing", () => {
        const steps = waterfallColumns([10, -4, 6, 0], { totals: [3] });
        const rows = ["a", "b", "c", "total"].map((step, i) => ({
            step,
            end: steps.y[i] as number,
            start: steps.fields.base[i] as number,
        }));
        const { container } = render(
            <Chart.Root
                rows={rows}
                series={[{ kind: "bar", x: "step", y: "end", base: "start" }]}
                host={HOST}
            >
                <Chart.Plot>
                    <Chart.Series />
                </Chart.Plot>
            </Chart.Root>,
        );
        expect(
            part(container, "bar").map((bar) =>
                bar.hasAttribute("data-decreasing"),
            ),
        ).toEqual([false, true, false, false]);
    });
});

describe("a range area", () => {
    const AREA: readonly SeriesSpec[] = [
        { kind: "area", x: "day", y: "high", base: "low" },
    ];
    const DAYS = [
        { day: 0, low: 2, high: 9 },
        { day: 1, low: 3, high: 11 },
        { day: 2, low: 1, high: 7 },
    ];

    it("draws its lower edge with Chart.Line edge=base", () => {
        const into: Into = { current: null };
        const { container } = render(
            <Chart.Root rows={DAYS} series={AREA} host={HOST}>
                <Chart.Plot>
                    <Chart.Series>
                        {() => (
                            <>
                                <Chart.Area />
                                <Chart.Line />
                                <Chart.Line edge="base" />
                            </>
                        )}
                    </Chart.Series>
                </Chart.Plot>
                <Capture into={into} />
            </Chart.Root>,
        );
        const series = into.current?.engine.get("view").series[0];
        const [top, base] = part(container, "line");
        expect(top?.getAttribute("d")).toBe(series?.line);
        expect(top?.hasAttribute("data-edge")).toBe(false);
        expect(base?.getAttribute("d")).toBe(series?.baseLine);
        expect(base?.getAttribute("data-edge")).toBe("base");
        expect(series?.baseLine).toMatch(/^M/);
    });

    it("its data table has a column for its values and one for its base, sortable by either", () => {
        const { container } = render(
            <Chart.Root rows={DAYS} series={AREA} host={HOST} format={FORMAT}>
                <Chart.DataTable rowHeight={20} />
            </Chart.Root>,
        );
        const headers = part(container, "data-table-header");
        expect(
            headers.map((header) => [
                header.getAttribute("data-series-id"),
                header.getAttribute("data-field"),
                header.textContent,
            ]),
        ).toEqual([
            [null, null, "day"],
            ["high", null, "high"],
            ["high", "base", "base"],
        ]);
        const cells = () =>
            part(container, "data-table-cell").map((cell) => [
                cell.getAttribute("data-field"),
                cell.textContent,
            ]);
        expect(cells().slice(0, 2)).toEqual([
            [null, "9"],
            ["base", "2"],
        ]);
        const sort = headers[2]?.querySelector(
            '[data-charts-part="data-table-sort"]',
        );
        expect(sort?.getAttribute("data-field")).toBe("base");
        fireEvent.click(sort as Element);
        expect(headers[2]?.getAttribute("aria-sort")).toBe("ascending");
        expect(headers[1]?.hasAttribute("aria-sort")).toBe(false);
        // sorted by the base: 1, 2, 3
        expect(cells().map(([, text]) => text)).toEqual([
            "7",
            "1",
            "9",
            "2",
            "11",
            "3",
        ]);
    });
});
