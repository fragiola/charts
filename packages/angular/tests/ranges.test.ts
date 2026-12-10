// Two-field series in the Angular parts, as packages/react's tests/ranges.test.tsx checks them:
// floating bars with `base`, `fields` and `data-decreasing`, an area's lower edge as
// `[chartLine] edge="base"`, the base as a second tooltip value, and a data table column per field.
import { describe, expect, it } from "vitest";
import { chartFormat } from "../src/format.ts";
import type { ChartBarState, SeriesSpec } from "../src/index.ts";
import { fakeHost } from "./fixtures/chart.ts";
import { hostOf, part } from "./fixtures/host.ts";
import { render, settle } from "./fixtures/render.ts";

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

/** A chart from rows, with the given content inside its root. */
const rows = (records: unknown, series: unknown, content: string) =>
    render(
        hostOf(
            `<div chartRoot [rows]="records" [series]="series" [host]="host" [format]="format" [chartRef]="capture">${content}</div>`,
            { records, series, host: fakeHost(), format: FORMAT, probe },
        ),
    );

describe("floating bars", () => {
    it("carry their base and fields in the state, and data-decreasing below their base", async () => {
        const { element, fixture } = await rows(
            TEMPERATURES,
            RANGE_BARS,
            `<svg chartPlot><svg:g chartSeries><ng-template chartSeriesTemplate><svg:rect *chartBars="let bar" [chartBar]="bar" #one="chartBar" [attr.data-test]="probe(one.state())" /></ng-template></svg:g></svg>`,
        );
        await settle(fixture);
        expect(
            part(element, "bar").map((bar) =>
                bar.hasAttribute("data-decreasing"),
            ),
        ).toEqual([false, false, true]);
        const [, , last] = part(element, "bar");
        expect(last?.getAttribute("data-test")).toBe("6 true 6");
    });

    it("the default tooltip writes the base in a second value, with data-field and no other text", async () => {
        const { element, fixture, component } = await rows(
            TEMPERATURES,
            RANGE_BARS,
            `<svg chartPlot><svg:g chartSeries /></svg><div chartTooltip></div>`,
        );
        const bar = component.chart?.engine.get("view").series[0]?.bars[1];
        if (!bar) throw new Error("a bar");
        component.chart?.engine.run("hover-at", {
            x: bar.x + bar.width / 2,
            y: bar.y + bar.height / 2,
        });
        await settle(fixture);
        const [item] = part(element, "tooltip-item");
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
    it("draws its lower edge with [chartLine] edge=base", async () => {
        const { element, fixture, component } = await rows(
            DAYS,
            AREA,
            `<svg chartPlot><svg:g chartSeries><ng-template chartSeriesTemplate><svg:path chartArea /><svg:path chartLine /><svg:path chartLine edge="base" /></ng-template></svg:g></svg>`,
        );
        await settle(fixture);
        const series = component.chart?.engine.get("view").series[0];
        const [top, base] = part(element, "line");
        expect(top?.getAttribute("d")).toBe(series?.line);
        expect(top?.hasAttribute("data-edge")).toBe(false);
        expect(base?.getAttribute("d")).toBe(series?.baseLine);
        expect(base?.getAttribute("data-edge")).toBe("base");
    });

    it("its data table has a column for its values and one for its base, sortable by either", async () => {
        const { element, fixture } = await rows(
            DAYS,
            AREA,
            `<div chartDataTable [rowHeight]="20"></div>`,
        );
        await settle(fixture);
        const headers = () => part(element, "data-table-header");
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
            part(element, "data-table-cell").map((cell) => [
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
        await settle(fixture);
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

/** What the bar test writes of a state: its base, whether it decreases, its stored base. */
function probe(state: ChartBarState): string {
    return `${state.base} ${state.decreasing} ${state.fields?.base}`;
}
