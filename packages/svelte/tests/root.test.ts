// The root's props as commands (`bind:*`, the `on…change` callbacks and the `default*` props),
// what it follows, the rows path, the external ref and the selector rune (packages/vue's
// tests/root.test.ts and tests/rows.test.ts in Svelte terms).
import { render } from "@testing-library/svelte";
import { tick } from "svelte";
import { describe, expect, it, vi } from "vitest";
import {
    type ChartContextValue,
    type ChartDocument,
    type ChartRef,
    createChartModel,
    createDataTable,
    dataExtentOf,
    type SeriesSpec,
    type ValidationIssue,
    type Viewport,
} from "../src/index.js";
import { createData, LINES } from "./fixtures/chart.js";
import RootBind from "./fixtures/root-bind.svelte";
import RootChart from "./fixtures/root-chart.svelte";
import RootInside from "./fixtures/root-inside.svelte";
import RootOutside from "./fixtures/root-outside.svelte";

const ONE: ChartDocument = { ...LINES, series: LINES.series.slice(0, 1) };

/** The next task: what a change renders must be in the page by then, not only after a tick. */
const nextTask = () => new Promise((resolve) => setTimeout(resolve, 0));

const part = (container: Element, name: string) => [
    ...container.querySelectorAll(`[data-charts-part="${name}"]`),
];

/** A root of RootChart with its props, and the chart it holds (followed through `capture`). */
function rootWith(props: Record<string, unknown>) {
    let chart: ChartContextValue | undefined;
    const result = render(RootChart, {
        capture: (value: ChartContextValue) => {
            chart = value;
        },
        ...props,
    });
    return {
        ...result,
        chart: () => {
            if (!chart) throw new Error("no chart");
            return chart;
        },
    };
}

describe("what Chart.Root follows", () => {
    it("keeps its chart for the same content, and loads another content as a new chart", async () => {
        const data = createData();
        const { chart, container, rerender } = rootWith({
            document: LINES,
            data,
        });
        await tick();
        const first = chart().model;
        await rerender({ document: { ...LINES }, data });
        expect(chart().model).toBe(first);
        await rerender({ document: ONE, data });
        expect(chart().model).not.toBe(first);
        expect(part(container, "series")).toHaveLength(1);
    });

    it("follows another model; a given model wins over the document", async () => {
        const data = createData();
        const a = createChartModel(LINES, { extentOf: dataExtentOf(data) });
        const b = createChartModel(ONE, { extentOf: dataExtentOf(data) });
        const { chart, container, rerender } = rootWith({
            document: LINES,
            model: a,
            data,
        });
        await tick();
        expect(chart().model).toBe(a);
        await rerender({ document: LINES, model: b, data });
        expect(chart().model).toBe(b);
        expect(part(container, "series")).toHaveLength(1);
    });

    it("follows another data store, drawing its values", async () => {
        const { chart, container, rerender } = rootWith({
            document: LINES,
            data: createData(),
        });
        await tick();
        const before = part(container, "line")[1]?.getAttribute("d");
        const other = createData();
        const x = new Float64Array([0, 500_000, 999_000]);
        other.set("b", { x, y: new Float64Array([0, 9, 1]) });
        await rerender({ document: LINES, data: other });
        expect(chart().data).toBe(other);
        expect(part(container, "line")[1]?.getAttribute("d")).not.toBe(before);
    });
});

describe("controlled and uncontrolled props are commands", () => {
    it("seeds a model the root creates from the default props", async () => {
        const { chart } = rootWith({
            document: LINES,
            data: createData(),
            defaultViewport: { x: [0, 500_000] },
            defaultHiddenSeries: ["b"],
            defaultSelection: [{ seriesId: "a", index: 3 }],
            defaultBrush: { ranges: [{ axisId: "x", range: [10, 20] }] },
        });
        await tick();
        const { model } = chart();
        expect(model.get("viewport")).toEqual({ x: [0, 500_000] });
        expect(model.is("series-hidden", { seriesId: "b" })).toBe(true);
        expect(model.get("selection")).toEqual([{ seriesId: "a", index: 3 }]);
        expect(model.get("brush")?.ranges[0]?.range).toEqual([10, 20]);
    });

    it("leaves a model the app gives as it is: the defaults are for the root's own", async () => {
        const data = createData();
        const model = createChartModel(LINES, { extentOf: dataExtentOf(data) });
        rootWith({ model, data, defaultViewport: { x: [0, 500_000] } });
        await tick();
        expect(model.get("viewport")).toEqual({});
    });

    it("applies controlled values, calls the change callbacks, and runs no command for equal values", async () => {
        const data = createData();
        const callbacks = {
            onbrushchange: vi.fn(),
            onfocusedpointchange: vi.fn(),
            onviewportchange: vi.fn(),
            onhiddenserieschange: vi.fn(),
            onselectionchange: vi.fn(),
            onfocuschange: vi.fn(),
            oncommit: vi.fn(),
        };
        const values = {
            document: LINES,
            data,
            brush: { ranges: [{ axisId: "x", range: [400_000, 200_000] }] },
            focusedPoint: { seriesId: "a", index: 5 },
            viewport: {},
            hiddenSeries: [],
            selection: [],
            ...callbacks,
        };
        const { chart, rerender } = rootWith(values);
        await tick();
        const { model } = chart();
        // the model keeps a range ascending
        expect(model.get("brush")?.ranges[0]?.range).toEqual([
            200_000, 400_000,
        ]);
        expect(model.get("focused-point")).toEqual({ seriesId: "a", index: 5 });
        const commits: string[] = [];
        model.subscribe((event) => commits.push(event.command));
        // the same values in new objects run no command
        await rerender({
            ...values,
            brush: { ranges: [{ axisId: "x", range: [400_000, 200_000] }] },
            focusedPoint: { seriesId: "a", index: 5 },
        });
        expect(commits).toEqual([]);
        await rerender({ ...values, brush: null, focusedPoint: null });
        expect(commits).toEqual(["brush.clear", "point.blur"]);
        expect(model.get("brush")).toBeNull();
        expect(callbacks.onbrushchange).toHaveBeenLastCalledWith(
            null,
            expect.objectContaining({ command: "brush.clear" }),
        );
        expect(callbacks.onfocusedpointchange).toHaveBeenLastCalledWith(
            null,
            expect.objectContaining({ command: "point.blur" }),
        );
        await rerender({
            ...values,
            brush: null,
            focusedPoint: null,
            viewport: { x: [0, 500_000] },
            hiddenSeries: ["b"],
            selection: [{ seriesId: "a", index: 1 }],
        });
        expect(model.get("viewport")).toEqual({ x: [0, 500_000] });
        expect(model.is("series-hidden", { seriesId: "b" })).toBe(true);
        expect(model.get("selection")).toEqual([{ seriesId: "a", index: 1 }]);
        // a command of the app's own is reported too
        model.run("point.focus", { seriesId: "a", index: 1 });
        expect(callbacks.onfocusedpointchange).toHaveBeenLastCalledWith(
            { seriesId: "a", index: 1 },
            expect.objectContaining({ command: "point.focus" }),
        );
        expect(callbacks.onfocuschange).toHaveBeenCalled();
        model.run("series.show", { seriesId: "b" });
        expect(callbacks.onhiddenserieschange).toHaveBeenLastCalledWith(
            [],
            expect.objectContaining({ command: "series.show" }),
        );
        model.run("viewport.reset", {});
        expect(callbacks.onviewportchange).toHaveBeenLastCalledWith(
            {},
            expect.objectContaining({ command: "viewport.reset" }),
        );
        model.run("selection.clear", {});
        expect(callbacks.onselectionchange).toHaveBeenLastCalledWith(
            [],
            expect.objectContaining({ command: "selection.clear" }),
        );
        expect(callbacks.oncommit).toHaveBeenLastCalledWith(
            expect.objectContaining({ command: "selection.clear" }),
        );
    });

    it("applies the controlled values it mounts with silently, as React does, and reports the next ones", async () => {
        const callbacks = {
            onviewportchange: vi.fn(),
            onhiddenserieschange: vi.fn(),
            onfocusedpointchange: vi.fn(),
            onfocuschange: vi.fn(),
            oncommit: vi.fn(),
            onissues: vi.fn(),
        };
        const values = {
            document: LINES,
            data: createData(),
            viewport: { x: [0, 500_000] },
            hiddenSeries: ["b"],
            focusedPoint: { seriesId: "a", index: 2 },
            ...callbacks,
        };
        const { chart, rerender } = rootWith(values);
        await tick();
        await nextTask();
        const { model } = chart();
        expect(model.get("viewport")).toEqual({ x: [0, 500_000] });
        expect(model.is("series-hidden", { seriesId: "b" })).toBe(true);
        expect(model.get("focused-point")).toEqual({ seriesId: "a", index: 2 });
        for (const callback of Object.values(callbacks)) {
            expect(callback).not.toHaveBeenCalled();
        }
        await rerender({ ...values, viewport: { x: [0, 400_000] } });
        expect(callbacks.onviewportchange).toHaveBeenLastCalledWith(
            { x: [0, 400_000] },
            expect.objectContaining({ command: "viewport.zoom" }),
        );
        expect(callbacks.oncommit).toHaveBeenCalledTimes(1);
    });

    it("writes a change back to a bound value, and applies the app's next one", async () => {
        let chart: ChartContextValue | undefined;
        let values:
            | { hidden: readonly string[]; viewport: Viewport }
            | undefined;
        const { container } = render(RootBind, {
            capture: (value: ChartContextValue) => {
                chart = value;
            },
            expose: (exposed: typeof values & object) => {
                values = exposed;
            },
        });
        await tick();
        chart?.model.run("series.hide", { seriesId: "a" });
        chart?.model.run("viewport.zoom", {
            axisId: "x",
            domain: [0, 500_000],
        });
        // rendered before the next task
        await nextTask();
        expect(container.querySelector("output")?.textContent).toBe("a");
        expect(values?.hidden).toEqual(["a"]);
        expect(values?.viewport).toEqual({ x: [0, 500_000] });
        // a copy the app may change: its deep state is no frozen value of the model's
        if (values) values.hidden = [...values.hidden, "b"];
        await nextTask();
        expect(chart?.model.is("series-hidden", { seriesId: "b" })).toBe(true);
        if (values) values.hidden = [];
        await nextTask();
        expect(chart?.model.is("series-hidden", { seriesId: "a" })).toBe(false);
        expect(container.querySelector("output")?.textContent).toBe("");
        expect(
            container.querySelectorAll('[data-charts-part="series"]'),
        ).toHaveLength(2);
    });

    it("writes back a copy the app may change in place, in its deep state", async () => {
        let chart: ChartContextValue | undefined;
        let values:
            | { hidden: readonly string[]; viewport: Viewport }
            | undefined;
        render(RootBind, {
            capture: (value: ChartContextValue) => {
                chart = value;
            },
            expose: (exposed: typeof values & object) => {
                values = exposed;
            },
        });
        await tick();
        chart?.model.run("viewport.zoom", {
            axisId: "x",
            domain: [0, 500_000],
        });
        await nextTask();
        // the model's value is frozen: a deep proxy of it throws on a write to one of its keys
        expect(Object.isFrozen(chart?.model.get("viewport"))).toBe(true);
        const viewport = values?.viewport as { x?: readonly number[] };
        expect(() => {
            viewport.x = [0, 250_000];
        }).not.toThrow();
        await nextTask();
        expect(chart?.model.get("viewport")).toEqual({ x: [0, 250_000] });
    });

    it("renders a change of the model before the next task", async () => {
        const { chart, container } = rootWith({
            document: LINES,
            data: createData(),
        });
        await tick();
        expect(part(container, "series")).toHaveLength(2);
        chart().model.run("series.hide", { seriesId: "b" });
        await nextTask();
        expect(part(container, "series")).toHaveLength(1);
        chart().model.run("viewport.zoom", {
            axisId: "x",
            domain: [0, 500_000],
        });
        await nextTask();
        expect(part(container, "root")[0]?.hasAttribute("data-zoomed")).toBe(
            true,
        );
    });
});

describe("a chart from an array of objects", () => {
    const SALES = [
        { month: "Jan", revenue: 120, cost: 80 },
        { month: "Feb", revenue: 180, cost: 95 },
        { month: "Mar", revenue: 150, cost: 110 },
        { month: "Apr", revenue: 210, cost: 100 },
    ];
    const LINE: readonly SeriesSpec[] = [
        { kind: "line", x: "month", y: "revenue" },
    ];

    it("draws the line and the axes with no scale, tick or colour configuration", async () => {
        const { container } = rootWith({
            rows: SALES,
            series: LINE,
            axes: true,
        });
        await tick();
        expect(part(container, "line")).toHaveLength(1);
        expect(part(container, "axis")).toHaveLength(2);
        expect(part(container, "axis-tick").length).toBeGreaterThan(4);
    });

    it("keeps its chart for inline rows and series with the same content", async () => {
        const { chart, rerender } = rootWith({ rows: SALES, series: LINE });
        await tick();
        const { model, data } = chart();
        const revision = data.revision();
        model.run("viewport.zoom", { axisId: "x", domain: [1, 3] });
        await rerender({
            rows: SALES.map((row) => ({ ...row })),
            series: [{ kind: "line", x: "month", y: "revenue" }],
        });
        expect(chart().model).toBe(model);
        expect(chart().data.revision()).toBe(revision);
        expect(chart().model.is("viewport-zoomed")).toBe(true);
    });

    it("updates the chart in place for other values of the same series, and is a new chart for other series", async () => {
        const two: readonly SeriesSpec[] = [
            { kind: "line", x: "month", y: "revenue" },
            { kind: "line", x: "month", y: "cost" },
        ];
        const { chart, container, rerender } = rootWith({
            rows: SALES,
            series: two,
        });
        await tick();
        const { model } = chart();
        model.run("series.hide", { seriesId: "cost" });
        await tick();
        const before = part(container, "line")[0]?.getAttribute("d");
        await rerender({
            series: two,
            rows: [
                ...SALES.map((row) => ({ ...row, revenue: row.revenue * 3 })),
                { month: "May", revenue: 900, cost: 10 },
            ],
        });
        expect(chart().model).toBe(model);
        expect(model.is("series-hidden", { seriesId: "cost" })).toBe(true);
        expect(chart().data.get("revenue")?.length).toBe(5);
        expect(part(container, "line")[0]?.getAttribute("d")).not.toBe(before);
        await rerender({
            rows: SALES,
            series: [{ kind: "bar", x: "month", y: "cost" }],
        });
        expect(chart().model).not.toBe(model);
        expect(part(container, "line")).toHaveLength(0);
        expect(part(container, "bar")).toHaveLength(4);
    });

    it("takes columns, and a table the app typed", async () => {
        const columns = {
            month: SALES.map((row) => row.month),
            revenue: SALES.map((row) => row.revenue),
        };
        // both in the page, the columns' first
        rootWith({ columns, series: LINE });
        rootWith({ table: createDataTable(SALES), series: LINE });
        await tick();
        const [byColumns, byTable] = part(document.body, "line");
        expect(byColumns?.getAttribute("d")).toBeTruthy();
        expect(byColumns?.getAttribute("d")).toBe(byTable?.getAttribute("d"));
    });

    it("reports the rows' issues, never throws, and an empty list when they are gone", async () => {
        const issues: (readonly ValidationIssue[])[] = [];
        const onissues = (found: readonly ValidationIssue[]) => {
            issues.push(found);
        };
        const profit: readonly SeriesSpec[] = [
            { kind: "line", x: "month", y: "profit" },
        ];
        const { container, rerender } = rootWith({
            rows: SALES,
            series: profit,
            onissues,
        });
        await tick();
        const root = () => part(container, "root")[0];
        expect(issues).toEqual([
            [{ path: "/series/0/y", message: 'names no field ("profit")' }],
        ]);
        expect(root()?.hasAttribute("data-invalid")).toBe(true);
        expect(part(container, "line")).toHaveLength(0);
        await rerender({
            rows: [...SALES, { month: "May", revenue: 90, cost: 70 }],
            series: profit,
            onissues,
        });
        expect(issues).toHaveLength(1);
        await rerender({ rows: SALES, series: LINE, onissues });
        expect(issues[1]).toEqual([]);
        expect(root()?.hasAttribute("data-invalid")).toBe(false);
        expect(part(container, "line")).toHaveLength(1);
    });

    it("is its container's width with an aspect, or the size given", async () => {
        const { container, rerender } = rootWith({
            rows: SALES,
            series: LINE,
            aspect: 2,
        });
        await tick();
        const root = part(container, "root")[0] as HTMLElement;
        expect(root.style.aspectRatio).toMatch(/^2( \/ 1)?$/);
        expect(root.style.width).toBe("");
        // `rerender` merges: a prop left out keeps its value
        await rerender({ aspect: undefined, width: 480, height: "20rem" });
        expect(root.style.aspectRatio).toBe("");
        expect(root.style.width).toBe("480px");
        expect(root.style.height).toBe("20rem");
        await rerender({ width: undefined, height: undefined });
        expect(root.getAttribute("style")).toBe("position: relative;");
    });
});

describe("useChartRef and useChartSelector", () => {
    it("gives a control outside the root the chart, and the slice it selects", async () => {
        const seen: boolean[] = [];
        let handle: ChartRef | undefined;
        const { container, rerender } = render(RootOutside, {
            seen,
            expose: (chart: ChartRef) => {
                handle = chart;
            },
        });
        await tick();
        const button = container.querySelector("button") as HTMLButtonElement;
        expect(button.hasAttribute("data-ready")).toBe(true);
        expect(button.disabled).toBe(true);
        const settled = seen.length;
        handle?.current?.model.run("selection.set", {
            points: [{ seriesId: "a", index: 1 }],
        });
        await nextTask();
        // a commit that leaves the selected slice alone changes nothing
        expect(seen).toHaveLength(settled);
        handle?.current?.model.run("viewport.zoom", {
            axisId: "x",
            domain: [0, 500_000],
        });
        await nextTask();
        expect(button.disabled).toBe(false);
        expect(seen).toHaveLength(settled + 1);
        button.click();
        await nextTask();
        expect(button.disabled).toBe(true);
        await rerender({ show: false });
        expect(handle?.current).toBeNull();
        expect(button.hasAttribute("data-ready")).toBe(false);
    });

    it("also takes a callback, called with null once the root is gone", async () => {
        const callback = vi.fn();
        const { unmount } = rootWith({
            document: LINES,
            data: createData(),
            chartRef: callback,
        });
        await tick();
        expect(callback.mock.calls[0]?.[0].engine).toBeDefined();
        unmount();
        expect(callback).toHaveBeenLastCalledWith(null);
    });

    it("inside the root, selects from the enclosing chart; outside, it says so", async () => {
        const seen: boolean[] = [];
        const { chart } = rootWith({
            document: LINES,
            data: createData(),
            inside: RootInside,
            insideProps: { seen },
        });
        await tick();
        chart().engine.run("hover-at", { x: 300, y: 100 });
        chart().model.run("series.hide", { seriesId: "b" });
        await nextTask();
        expect(seen).toEqual([false]);
        chart().model.run("viewport.zoom", {
            axisId: "x",
            domain: [0, 500_000],
        });
        await nextTask();
        expect(seen).toEqual([false, true]);
        expect(() => render(RootInside, { seen: [] })).toThrow(
            /inside <Chart.Root>/,
        );
    });
});

describe("the life cycle", () => {
    it("holds no model or data subscription after unmount", async () => {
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
        const { unmount } = rootWith({ model, data, overlays: true });
        await tick();
        expect(live.model).toBeGreaterThan(0);
        expect(live.data).toBeGreaterThan(0);
        unmount();
        expect(live).toEqual({ model: 0, data: 0 });
    });
});
