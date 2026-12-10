// Two-field series in the Svelte parts, as packages/react's tests/ranges.test.tsx checks them:
// floating bars with `base`, `fields` and `data-decreasing`, an area's lower edge as
// `Chart.Line edge="base"`, the base as a second tooltip value, and a data table column per field.
import { render } from "@testing-library/svelte";
import { tick } from "svelte";
import { describe, expect, it } from "vitest";
import { chartFormat } from "../src/format.js";
import type {
    ChartBarState,
    ChartContextValue,
    SeriesSpec,
} from "../src/index.js";
import RangesChart from "./fixtures/ranges-chart.svelte";

const FORMAT = chartFormat({ locale: "en-US" });
const TEMPERATURES = [
    { month: "Jan", low: 2, high: 9 },
    { month: "Feb", low: 3, high: 11 },
    { month: "Mar", low: 6, high: 4 },
];
const RANGE_BARS: readonly SeriesSpec[] = [
    { kind: "bar", x: "month", y: "high", base: "low" },
];
const AREA: readonly SeriesSpec[] = [
    { kind: "area", x: "day", y: "high", base: "low" },
];
const DAYS = [
    { day: 0, low: 2, high: 9 },
    { day: 1, low: 3, high: 11 },
    { day: 2, low: 1, high: 7 },
];

const part = (container: Element, name: string) => [
    ...container.querySelectorAll(`[data-charts-part="${name}"]`),
];

function draw(props: Record<string, unknown>) {
    let chart: ChartContextValue | undefined;
    const result = render(RangesChart, {
        format: FORMAT,
        capture: (value: ChartContextValue) => {
            chart = value;
        },
        ...props,
    } as never);
    return { ...result, chart: () => chart as ChartContextValue };
}

describe("floating bars", () => {
    it("carry their base and fields in the state, and data-decreasing below their base", async () => {
        const seen: ChartBarState[] = [];
        const { container } = draw({
            scene: "bars",
            rows: TEMPERATURES,
            series: RANGE_BARS,
            seen,
        });
        await tick();
        expect(
            part(container, "bar").map((bar) =>
                bar.hasAttribute("data-decreasing"),
            ),
        ).toEqual([false, false, true]);
        expect(
            seen.filter((state) => state.bar.index === 2).at(-1),
        ).toMatchObject({ base: 6, decreasing: true, fields: { base: 6 } });
    });

    it("the default tooltip writes the base in a second value, with data-field and no other text", async () => {
        const { container, chart } = draw({
            scene: "tooltip",
            rows: TEMPERATURES,
            series: RANGE_BARS,
        });
        await tick();
        const bar = chart().engine.get("view").series[0]?.bars[1];
        if (!bar) throw new Error("a bar");
        chart().engine.run("hover-at", {
            x: bar.x + bar.width / 2,
            y: bar.y + bar.height / 2,
        });
        await tick();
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
});

describe("a range area", () => {
    it("draws its lower edge with Chart.Line edge=base", async () => {
        const { container, chart } = draw({
            scene: "edges",
            rows: DAYS,
            series: AREA,
        });
        await tick();
        const series = chart().engine.get("view").series[0];
        const [top, base] = part(container, "line");
        expect(top?.getAttribute("d")).toBe(series?.line);
        expect(top?.hasAttribute("data-edge")).toBe(false);
        expect(base?.getAttribute("d")).toBe(series?.baseLine);
        expect(base?.getAttribute("data-edge")).toBe("base");
    });

    it("its data table has a column for its values and one for its base, sortable by either", async () => {
        const { container } = draw({
            scene: "table",
            rows: DAYS,
            series: AREA,
        });
        await tick();
        const headers = () => part(container, "data-table-header");
        expect(
            headers().map((header) => [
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
        const sort = headers()[2]?.querySelector(
            '[data-charts-part="data-table-sort"]',
        ) as HTMLElement;
        expect(sort.getAttribute("data-field")).toBe("base");
        sort.click();
        await tick();
        expect(headers()[2]?.getAttribute("aria-sort")).toBe("ascending");
        expect(headers()[1]?.hasAttribute("aria-sort")).toBe(false);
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
