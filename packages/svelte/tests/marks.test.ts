// The bar, point, selected-point, mark and guide parts in Svelte (packages/react's
// tests/parts.test.tsx and marks.test.tsx, packages/vue's tests/parts.test.ts): their data-*,
// state and geometry, the `children` snippets per entity, the `render` snippet and the class and
// style functions of the state.
import { render } from "@testing-library/svelte";
import { tick } from "svelte";
import { describe, expect, it } from "vitest";
import { createTestLayout } from "../../core/tests/fixtures/test-layout.ts";
import {
    type ChartContextValue,
    type ChartDocument,
    createChartData,
    type Mark,
} from "../src/index.js";
import { BARS, createData, LINES } from "./fixtures/chart.js";
import MarksChart from "./fixtures/marks-chart.svelte";

const part = (container: Element, name: string) => [
    ...container.querySelectorAll(`[data-charts-part="${name}"]`),
];

function draw(props: Record<string, unknown>) {
    let chart: ChartContextValue | undefined;
    const result = render(MarksChart, {
        document: LINES,
        data: createData(),
        capture: (value: ChartContextValue) => {
            chart = value;
        },
        ...props,
    } as never);
    return { ...result, chart: () => chart as ChartContextValue };
}

const SCATTER: ChartDocument = {
    ...LINES,
    series: [{ id: "s", kind: "scatter", xAxisId: "x", yAxisId: "y" }],
};

function scatter() {
    const data = createChartData();
    data.set("s", {
        x: new Float64Array([0, 1000, 2000]),
        y: new Float64Array([1, Number.NaN, 3]),
    });
    return data;
}

describe("bars, points and series", () => {
    it("draws grouped bars, marks the selected one, and every series part says its index", async () => {
        const { container, chart } = draw({ scene: "bars", document: BARS });
        await tick();
        const bars = part(container, "bar");
        expect(bars).toHaveLength(6);
        expect(bars[0]?.tagName).toBe("rect");
        expect(bars[0]?.getAttribute("data-series-index")).toBe("1");
        expect(bars[0]?.getAttribute("data-orientation")).toBe("vertical");
        expect(Number(bars[0]?.getAttribute("width"))).toBeGreaterThan(0);
        chart().model.run("selection.set", {
            points: [{ seriesId: "q", index: 1 }],
        });
        await tick();
        const selected = container.querySelectorAll(
            '[data-charts-part="bar"][data-selected]',
        );
        expect(selected).toHaveLength(1);
        expect(selected[0]?.getAttribute("data-series-id")).toBe("q");
        expect(selected[0]?.getAttribute("data-index")).toBe("1");
        expect(container.textContent?.trim()).toBe("");
    });

    it("keeps a bar's element while its rectangle changes", async () => {
        const { container, chart } = draw({ scene: "bars", document: BARS });
        await tick();
        const first = part(container, "bar")[0];
        chart().model.run("series.hide", { seriesId: "q" });
        await tick();
        const bars = part(container, "bar");
        expect(bars).toHaveLength(3);
        expect(bars[0]).toBe(first);
    });

    it("draws a point per drawn data point, none for a missing value, none past `max`, a shape as a path", async () => {
        const circles = draw({
            scene: "points",
            document: SCATTER,
            data: scatter(),
        });
        await tick();
        const points = part(circles.container, "point");
        expect(points.map((point) => point.getAttribute("data-index"))).toEqual(
            ["0", "2"],
        );
        expect(points[0]?.tagName).toBe("circle");
        expect(points[0]?.getAttribute("r")).toBe("3");
        expect(points[0]?.hasAttribute("data-shape")).toBe(false);
        expect(points[0]?.getAttribute("data-series-index")).toBe("1");
        circles.unmount();
        const squares = draw({
            scene: "points",
            document: SCATTER,
            data: scatter(),
            shape: "square",
        });
        await tick();
        const [square] = part(squares.container, "point");
        expect(square?.tagName).toBe("path");
        expect(square?.getAttribute("data-shape")).toBe("square");
        expect(square?.getAttribute("d")).toMatch(/^M/);
        expect(square?.hasAttribute("r")).toBe(false);
        squares.unmount();
        const few = draw({
            scene: "points",
            document: SCATTER,
            data: scatter(),
            max: 1,
        });
        await tick();
        expect(part(few.container, "point")).toHaveLength(0);
    });

    it("draws the bare part of each kind with no snippet, and only the kinds asked for", async () => {
        const { container } = draw({ scene: "kinds" });
        await tick();
        const layers = part(container, "series-layer");
        expect(layers[0]?.children).toHaveLength(0);
        expect(part(container, "line")).toHaveLength(2);
    });

    it("gives the render snippet the bar's props and state, and resolves class and style from it", async () => {
        const { container, chart } = draw({ scene: "render", document: BARS });
        await tick();
        const bar = part(container, "bar")[0];
        expect(bar?.getAttribute("data-own")).toBe("0");
        expect(bar?.getAttribute("class")).toBe("s1");
        expect(bar?.getAttribute("style")).toMatch(/^opacity: 0\.5;?$/);
        chart().model.run("selection.set", {
            points: [{ seriesId: "p", index: 0 }],
        });
        await tick();
        expect(part(container, "bar")[0]?.getAttribute("style")).toMatch(
            /^opacity: 1;?$/,
        );
    });
});

describe("Chart.SelectedPoints", () => {
    it("draws a mark per selected point of a visible series, in a clipped g", async () => {
        const seen: unknown[] = [];
        const { container, chart } = draw({ scene: "selected", seen });
        await tick();
        const bare = container.querySelector('[data-testid="bare"]');
        expect(bare?.getAttribute("data-charts-part")).toBe("selected-points");
        expect(bare?.getAttribute("clip-path")).toMatch(/^url\(#/);
        expect(bare?.children).toHaveLength(0);
        chart().model.run("selection.set", {
            points: [
                { seriesId: "a", index: 2 },
                { seriesId: "b", index: 999_999 },
            ],
        });
        await tick();
        expect(bare?.children).toHaveLength(1);
        expect(bare?.firstElementChild?.getAttribute("data-selected")).toBe("");
        const own = container.querySelector('[data-testid="own"]');
        expect(own?.firstElementChild?.getAttribute("class")).toBe("on");
        expect(own?.firstElementChild?.getAttribute("r")).toBe("6");
        expect(seen).toHaveLength(1);
        chart().model.run("series.hide", { seriesId: "a" });
        await tick();
        expect(bare?.children).toHaveLength(0);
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
        const seen: Mark[] = [];
        const { container, chart } = draw({
            scene: "layout",
            document: LAYOUT,
            data: layoutData(),
            layout: createTestLayout(),
            seen,
        });
        await tick();
        const marks = part(container, "mark");
        expect(marks.length).toBeGreaterThan(0);
        expect(marks[0]?.getAttribute("d")).toMatch(/^M/);
        expect(marks[0]?.getAttribute("data-series-id")).toBe("share");
        expect(
            container.querySelectorAll(
                '[data-testid="baselines"] [data-charts-part="guide"]',
            ),
        ).toHaveLength(1);
        expect(container.querySelector('[data-kind="frame"]')).not.toBeNull();
        const layer = container.querySelector('[data-testid="selected"]');
        expect(layer?.children).toHaveLength(0);
        chart().model.run("selection.set", {
            points: [{ seriesId: "share", index: 2 }],
        });
        chart().model.run("point.focus", { seriesId: "share", index: 0 });
        await tick();
        expect(layer?.children).toHaveLength(1);
        expect(layer?.firstElementChild?.getAttribute("class")).toBe("ring");
        expect(seen.at(-1)?.index).toBe(2);
        const mark = (index: number) =>
            container.querySelector(
                `[data-charts-part="marks"]:not([data-testid]) [data-charts-part="mark"][data-index="${index}"]:not([data-part])`,
            );
        expect(mark(2)?.hasAttribute("data-selected")).toBe(true);
        expect(mark(0)?.hasAttribute("data-focused")).toBe(true);
        expect(container.textContent?.trim()).toBe("");
    });
});
