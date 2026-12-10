// Every SVG-layer part's state as data-* and its geometry, in Angular (packages/vue's
// tests/parts.test.ts, packages/react's parts, marks and brush tests): axes and ticks, gridlines,
// crosshair, tooltip, bars, points, series, legend, empty state, brush and handles, marks and
// guides.
import { describe, expect, it } from "vitest";
import { createTestLayout } from "../../core/tests/fixtures/test-layout.ts";
import {
    type ChartDocument,
    type ChartTickFormatter,
    createChartData,
} from "../src/index.ts";
import { BARS, LINES } from "./fixtures/chart.ts";
import { chart, part } from "./fixtures/host.ts";
import { settle } from "./fixtures/render.ts";

const TICK = `<svg:g *chartAxisTicks="let tick" [chartAxisTick]="tick"><svg:line chartAxisTickMark /><svg:text chartAxisTickLabel [lines]="['' + tick.value]" /></svg:g>`;

describe("axes and ticks", () => {
    it("draws the axis' line on its edge, and bare ticks with a mark and no text without a format", async () => {
        const { element } = await chart({
            plot: `<svg:g chartAxis axisId="x" /><svg:g chartAxis axisId="y" />`,
        });
        const [x, y] = part(element, "axis");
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
        expect(part(element, "axis-tick-label")).toHaveLength(0);
        expect(element.textContent?.trim()).toBe("");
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
        const { element } = await chart({
            document: BARS,
            fields: { tickFormat: format },
            plot: `<svg:g chartAxis axisId="x"><svg:g *chartAxisTicks="let tick; format: tickFormat; let lines = lines" [chartAxisTick]="tick"><svg:text chartAxisTickLabel [lines]="lines" /></svg:g></svg:g>`,
        });
        const labels = part(element, "axis-tick-label");
        expect(labels.map((label) => label.textContent)).toEqual([
            "jantwo",
            "febtwo",
            "martwo",
        ]);
        const lines = part(element, "axis-tick-label-line");
        expect(lines).toHaveLength(6);
        expect(lines[1]?.getAttribute("dy")).toMatch(/em$/);
        expect(seen.at(-1)).toEqual({ categories: ["jan", "feb", "mar"] });
    });

    it("points marks and labels away from the plot on every edge, mirrored in rtl", async () => {
        const plot = `
            <svg:g chartAxis axisId="x">${TICK}</svg:g>
            <svg:g chartAxis axisId="x" edge="top">${TICK}</svg:g>
            <svg:g chartAxis axisId="y">${TICK}</svg:g>
            <svg:g chartAxis axisId="y" edge="end">${TICK}</svg:g>`;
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
        const ltr = await chart({ plot });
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
        ltr.fixture.destroy();
        const rtl = await chart({ plot, root: `dir="rtl"` });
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
        const { element } = await chart({
            plot: `<svg:g chartAxis axisId="x"><svg:g *chartAxisTicks="let tick" [chartAxisTick]="tick"><svg:line chartAxisTickMark [length]="10" /><svg:text chartAxisTickLabel [offset]="3">t</svg:text></svg:g></svg:g>`,
        });
        const [mark] = part(element, "axis-tick-mark");
        const [label] = part(element, "axis-tick-label");
        expect(mark?.getAttribute("y2")).toBe("10");
        expect(label?.getAttribute("y")).toBe("3");
        expect(label?.textContent).toBe("t");
    });

    it("draws a gridline across the plot at each tick, the group on no edge", async () => {
        const { element } = await chart({
            plot: `<svg:g chartGridlines axisId="y" />`,
        });
        const [group] = part(element, "gridlines");
        expect(group?.getAttribute("data-axis-id")).toBe("y");
        expect(group?.hasAttribute("data-edge")).toBe(false);
        const lines = part(element, "gridline");
        expect(lines.length).toBeGreaterThan(1);
        expect(lines[0]?.getAttribute("x1")).toBe("40");
        expect(lines[0]?.getAttribute("x2")).toBe("1000");
        expect(lines[0]?.getAttribute("data-dimension")).toBe("y");
    });
});

describe("the crosshair and the tooltip", () => {
    it("render only while the pointer is over the plot, on the point under it", async () => {
        const { fixture, element, component } = await chart({
            plot: `<svg:g chartCrosshair />`,
            outside: `<div chartTooltip [offset]="0"></div>`,
        });
        expect(part(element, "crosshair")).toHaveLength(0);
        expect(part(element, "tooltip")).toHaveLength(0);
        component.chart?.engine.run("hover-at", { x: 500, y: 190 });
        await settle(fixture);
        const target = component.chart?.engine.get("hover")?.target;
        const [crosshair] = part(element, "crosshair");
        expect(crosshair?.getAttribute("pointer-events")).toBe("none");
        expect(crosshair?.getAttribute("data-scope")).toBe("point");
        expect(crosshair?.hasAttribute("data-targeted")).toBe(true);
        const [marker] = part(element, "crosshair-marker");
        expect(marker?.getAttribute("cx")).toBe(String(target?.px));
        expect(marker?.getAttribute("r")).toBe("4");
        expect(part(element, "crosshair-line")).toHaveLength(1);
        const [tooltip] = part(element, "tooltip") as HTMLElement[];
        expect(tooltip?.style.transform).toBe(
            `translate(${Math.round(target?.px ?? 0)}px, ${Math.round(target?.py ?? 0)}px)`,
        );
        expect(tooltip?.style.pointerEvents).toBe("none");
        expect(tooltip?.getAttribute("data-side")).toBe("right");
        expect(tooltip?.getAttribute("data-series-id")).toBe(target?.seriesId);
        // no format: the series' id and no value
        expect(part(element, "tooltip-label")[0]?.textContent).toBe(
            target?.seriesId,
        );
        expect(part(element, "tooltip-value")).toHaveLength(0);
        component.chart?.engine.run("clear-hover");
        await settle(fixture);
        expect(part(element, "crosshair")).toHaveLength(0);
        expect(part(element, "tooltip")).toHaveLength(0);
    });

    it("draws a line per axis, each with its axis' value in its state; the tooltip's content reads its state", async () => {
        const { fixture, element, component } = await chart({
            plot: `<svg:g chartCrosshair scope="axis" #crosshair="chartCrosshair">
                <svg:line chartCrosshairLine axisId="x" #line="chartCrosshairLine" [attr.data-value]="line.state()?.value" />
                <svg:line chartCrosshairLine axisId="y" />
                <svg:g data-charts-part="count">{{ crosshair.state()?.points?.length }}</svg:g>
            </svg:g>`,
            outside: `<div chartTooltip scope="axis" #tooltip="chartTooltip">@for (point of tooltip.state()?.points ?? [];  track point.seriesId) {<span>{{ point.seriesId }}</span>}</div>`,
        });
        component.chart?.engine.run("hover-at", { x: 500, y: 190 });
        await settle(fixture);
        const lines = part(element, "crosshair-line");
        expect(
            lines.map((line) => line.getAttribute("data-dimension")),
        ).toEqual(["x", "y"]);
        expect(lines[0]?.getAttribute("x1")).toBe(lines[0]?.getAttribute("x2"));
        expect(lines[1]?.getAttribute("y1")).toBe(lines[1]?.getAttribute("y2"));
        expect(Number(lines[0]?.getAttribute("data-value"))).toBeGreaterThan(0);
        expect(part(element, "count")[0]?.textContent).toBe("2");
        expect(part(element, "tooltip")[0]?.textContent).toBe("ab");
    });
});

describe("bars, points and series", () => {
    it("draws grouped bars, marks the selected one, and every series part says its index", async () => {
        const { fixture, element, component } = await chart({
            document: BARS,
            plot: `<svg:g chartSeries><ng-template chartSeriesTemplate><svg:rect *chartBars="let bar" [chartBar]="bar" /></ng-template></svg:g>`,
        });
        const bars = part(element, "bar");
        expect(bars).toHaveLength(6);
        expect(bars[0]?.getAttribute("data-series-index")).toBe("1");
        component.chart?.model.run("selection.set", {
            points: [{ seriesId: "q", index: 1 }],
        });
        await settle(fixture);
        const selected = element.querySelectorAll(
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
            return data;
        };
        const draw = (point: string) =>
            chart({
                document: SCATTER,
                data: scatter(),
                plot: `<svg:g chartSeries><ng-template chartSeriesTemplate>${point}</ng-template></svg:g>`,
            });
        const circles = await draw(
            `<svg:circle *chartPoints="let point" [chartPoint]="point" />`,
        );
        const points = part(circles.element, "point");
        expect(points.map((point) => point.getAttribute("data-index"))).toEqual(
            ["0", "2"],
        );
        expect(points[0]?.tagName).toBe("circle");
        expect(points[0]?.getAttribute("r")).toBe("3");
        expect(points[0]?.hasAttribute("data-shape")).toBe(false);
        const squares = await draw(
            `<svg:path *chartPoints="let point" [chartPoint]="point" shape="square" />`,
        );
        const [square] = part(squares.element, "point");
        expect(square?.tagName).toBe("path");
        expect(square?.getAttribute("data-shape")).toBe("square");
        expect(square?.getAttribute("d")).toMatch(/^M/);
        const few = await draw(
            `<svg:circle *chartPoints="let point; max: 1" [chartPoint]="point" />`,
        );
        expect(part(few.element, "point")).toHaveLength(0);
    });

    it("draws the bare part of each kind with no template, and only the kinds asked for", async () => {
        const { element } = await chart({
            plot: `<svg:g chartSeries kind="bar" /><svg:g chartSeries />`,
        });
        const layers = part(element, "series-layer");
        expect(layers[0]?.children).toHaveLength(0);
        expect(part(element, "line")).toHaveLength(2);
    });

    it("draws an area under its line, both in the series' own `g`", async () => {
        const AREAS: ChartDocument = {
            ...LINES,
            series: LINES.series.map((series) => ({
                ...series,
                kind: "area" as const,
            })),
        };
        const { element } = await chart({
            document: AREAS,
            plot: `<svg:g chartSeries itemClass="item" />`,
        });
        const [group] = part(element, "series");
        expect(group?.getAttribute("class")).toBe("item");
        expect(
            [...(group?.children ?? [])].map((child) =>
                child.getAttribute("data-charts-part"),
            ),
        ).toEqual(["area", "line"]);
        expect(part(element, "area")[0]?.getAttribute("d")).toMatch(/^M/);
    });
});

describe("the legend", () => {
    it("lists every series with a toggle; `reversed` lists the last first", async () => {
        const { fixture, element, component } = await chart({
            outside: `<div chartLegend reversed></div>`,
        });
        const [legend] = part(element, "legend");
        expect(legend?.hasAttribute("data-reversed")).toBe(true);
        const items = part(element, "legend-item") as HTMLElement[];
        expect(
            items.map((item) => item.getAttribute("data-series-id")),
        ).toEqual(["b", "a"]);
        expect(items[0]?.getAttribute("data-kind")).toBe("line");
        expect(items[0]?.getAttribute("aria-pressed")).toBe("true");
        items[0]?.click();
        await settle(fixture);
        expect(
            component.chart?.model.is("series-hidden", { seriesId: "b" }),
        ).toBe(true);
        expect(items[0]?.hasAttribute("data-hidden")).toBe(true);
        expect(items[0]?.getAttribute("aria-pressed")).toBe("false");
        expect(part(element, "series")).toHaveLength(0);
    });

    it("renders the app's item template, its toggle on the app's element", async () => {
        const { fixture, element, component } = await chart({
            outside: `<ul chartLegend><li *chartLegendTemplate="let series"><button [chartLegendItem]="series.id" class="toggle">{{ series.id }}</button></li></ul>`,
        });
        const items = part(element, "legend-item") as HTMLElement[];
        expect(items.map((item) => item.textContent)).toEqual(["a", "b"]);
        expect(items[0]?.getAttribute("class")).toBe("toggle");
        expect(items[0]?.getAttribute("type")).toBe("button");
        items[1]?.click();
        await settle(fixture);
        expect(
            component.chart?.model.is("series-hidden", { seriesId: "b" }),
        ).toBe(true);
    });
});

describe("[chartEmpty]", () => {
    it("shows the app's content over the plot while no series has a point", async () => {
        const data = createChartData();
        const { fixture, element } = await chart({
            data,
            outside: `<div chartEmpty>No data</div>`,
        });
        const [empty] = part(element, "empty") as HTMLElement[];
        expect(empty?.textContent).toBe("No data");
        expect(empty?.style.position).toBe("absolute");
        expect(empty?.style.left).toBe("40px");
        expect(empty?.style.width).toBe("960px");
        expect(empty?.style.height).toBe("380px");
        data.set("a", { x: Float64Array.of(0, 1), y: Float64Array.of(1, 2) });
        await settle(fixture);
        expect(part(element, "empty")).toHaveLength(0);
    });
});

describe("the brush and its handles", () => {
    const HANDLES = `
        <svg:rect chartBrush />
        <svg:rect chartBrushHandle edge="start" />
        <svg:rect chartBrushHandle edge="end" [size]="10" [valueText]="endText" />`;
    const fields = {
        endText: (state: { value: number }) => `to ${state.value}`,
    };
    const brushed = async (plot = HANDLES) => {
        const rendered = await chart({ plot, fields });
        rendered.component.chart?.model.run("brush.set", {
            ranges: [{ axisId: "x", range: [200_000, 400_000] }],
        });
        await settle(rendered.fixture);
        return rendered;
    };

    it("renders a handle on each end while there is a brush, as sliders", async () => {
        const unbrushed = await chart({ plot: HANDLES, fields });
        expect(part(unbrushed.element, "brush-handle")).toHaveLength(0);
        unbrushed.fixture.destroy();
        const { element } = await brushed();
        const [brush] = part(element, "brush");
        const [start, end] = part(element, "brush-handle");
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
        const { fixture, element, component } = await brushed();
        const end = part(element, "brush-handle")[1] as Element;
        end.dispatchEvent(
            new KeyboardEvent("keydown", {
                key: "ArrowRight",
                bubbles: true,
                cancelable: true,
            }),
        );
        await settle(fixture);
        const range = component.chart?.model.get("brush")?.ranges[0]?.range;
        expect(range?.[0]).toBe(200_000);
        expect(range?.[1]).toBeGreaterThan(400_000);
        expect(Number(end.getAttribute("aria-valuenow"))).toBe(range?.[1]);
        expect(component.chart?.model.get("focused-point")).toBeNull();
    });

    it("with `focusable`, the body is a slider whose keys move it", async () => {
        const { fixture, element, component } = await chart({
            plot: `<svg:rect chartBrush focusable [valueText]="bodyText" />`,
            fields: {
                bodyText: (state: {
                    view: { ranges: readonly { range: readonly number[] }[] };
                }) => `${state.view.ranges[0]?.range[0]} on`,
            },
        });
        component.chart?.model.run("brush.set", {
            ranges: [{ axisId: "x", range: [200_000, 400_000] }],
        });
        await settle(fixture);
        const [brush] = part(element, "brush");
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
        await settle(fixture);
        expect(component.chart?.model.get("brush")?.ranges[0]?.range[1]).toBe(
            999_000,
        );
    });

    it("a handle's drag moves its end, and is a brushing gesture", async () => {
        const { fixture, element, component } = await brushed();
        const root = part(element, "root")[0] as Element;
        const start = part(element, "brush-handle")[0] as Element;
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
        await settle(fixture);
        expect(root.hasAttribute("data-brushing")).toBe(true);
        expect(start.hasAttribute("data-brushing")).toBe(true);
        press("pointerup", 140);
        await settle(fixture);
        expect(root.hasAttribute("data-brushing")).toBe(false);
        expect(component.chart?.model.get("brush")?.ranges[0]?.range[1]).toBe(
            400_000,
        );
        expect(component.chart?.model.get("viewport")).toEqual({});
    });
});

describe("[chartMarks] and [chartGuides]", () => {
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
        const { fixture, element, component } = await chart({
            document: LAYOUT,
            data: layoutData(),
            root: `[layout]="layout"`,
            fields: { layout: createTestLayout() },
            plot: `
                <svg:g chartGuides />
                <svg:g chartGuides kind="baseline" data-testid="baselines" />
                <svg:g chartMarks />
                <svg:g chartMarks selected data-testid="selected"><svg:path *chartMarksTemplate="let mark" [chartMark]="mark" class="ring" [attr.data-seen]="mark.index" /></svg:g>`,
        });
        const marks = part(element, "mark");
        expect(marks.length).toBeGreaterThan(0);
        expect(marks[0]?.getAttribute("d")).toMatch(/^M/);
        expect(marks[0]?.getAttribute("data-series-id")).toBe("share");
        expect(
            element.querySelectorAll(
                '[data-testid="baselines"] [data-charts-part="guide"]',
            ),
        ).toHaveLength(1);
        expect(element.querySelector('[data-kind="frame"]')).not.toBeNull();
        const layer = element.querySelector('[data-testid="selected"]');
        expect(layer?.children).toHaveLength(0);
        component.chart?.model.run("selection.set", {
            points: [{ seriesId: "share", index: 2 }],
        });
        component.chart?.model.run("point.focus", {
            seriesId: "share",
            index: 0,
        });
        await settle(fixture);
        expect(layer?.children).toHaveLength(1);
        expect(layer?.firstElementChild?.getAttribute("class")).toBe("ring");
        expect(layer?.firstElementChild?.getAttribute("data-seen")).toBe("2");
        const mark = (index: number) =>
            element.querySelector(
                `[data-charts-part="marks"]:not([data-testid]) [data-charts-part="mark"][data-index="${index}"]:not([data-part])`,
            );
        expect(mark(2)?.hasAttribute("data-selected")).toBe(true);
        expect(mark(0)?.hasAttribute("data-focused")).toBe(true);
        expect(element.textContent?.trim()).toBe("");
    });
});
