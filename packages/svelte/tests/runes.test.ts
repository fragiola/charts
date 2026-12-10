// The lower layer: the runes give the app's own elements what the parts read, through getters that
// follow the chart (packages/react's hooks, packages/vue's composables, in Svelte's form:
// `current`, or `{ state, props }`). An argument given as a getter is followed.
import { render } from "@testing-library/svelte";
import { tick } from "svelte";
import { describe, expect, it } from "vitest";
import {
    type ChartContextValue,
    type ChartFormat,
    createChartModel,
} from "../src/index.js";
import { createData, LINES } from "./fixtures/chart.js";
import RunesChart from "./fixtures/runes-chart.svelte";
import RunesEffectChart from "./fixtures/runes-effect-chart.svelte";
import RunesOutside from "./fixtures/runes-outside.svelte";

function draw(props: Record<string, unknown> = {}) {
    const read: Record<string, unknown> = {};
    let chart: ChartContextValue | undefined;
    const result = render(RunesChart, {
        read,
        capture: (value: ChartContextValue) => {
            chart = value;
        },
        ...props,
    });
    return {
        ...result,
        read,
        chart: () => {
            if (!chart) throw new Error("no chart");
            return chart;
        },
    };
}

describe("the runes", () => {
    it("give the chart's state through getters that follow it", async () => {
        const { read, chart } = draw();
        await tick();
        expect(read.axis).toMatchObject({
            axisId: "x",
            dimension: "x",
            edge: "bottom",
            zoomed: false,
        });
        expect(read.axisProps).toEqual({
            "data-axis-id": "x",
            "data-dimension": "x",
            "data-edge": "bottom",
        });
        expect(read.hover).toBeNull();
        expect(read.points).toEqual([]);
        expect((read.view as { series: unknown[] }).series).toHaveLength(2);
        expect(read.layout).toBeUndefined();
        expect((read.summary as { series: unknown[] }).series).toHaveLength(2);
        expect(read.brush).toBeNull();
        expect(read.empty).toBe(false);
        expect(read.gesture).toEqual({
            panning: false,
            brushing: false,
            zooming: false,
            pressing: false,
        });
        expect(read.format).toBeUndefined();
        expect(read.model).toBe(chart().model);
        chart().engine.run("hover-at", { x: 500, y: 190 });
        chart().model.run("brush.set", {
            ranges: [{ axisId: "x", range: [200_000, 400_000] }],
        });
        chart().model.run("viewport.zoom", {
            axisId: "x",
            domain: [0, 500_000],
        });
        await tick();
        expect(read.hover).not.toBeNull();
        expect((read.points as unknown[]).length).toBe(2);
        expect(read.brush).not.toBeNull();
        expect(read.axis).toMatchObject({ zoomed: true });
        expect(read.axisProps).toMatchObject({ "data-zoomed": "" });
    });

    it("follow their getter arguments: another axis id, another edge", async () => {
        const { read, rerender } = draw();
        await tick();
        expect(read.axis).toMatchObject({ axisId: "x", edge: "bottom" });
        await rerender({ axisId: "y" });
        await tick();
        expect(read.axis).toMatchObject({
            axisId: "y",
            dimension: "y",
            edge: "start",
        });
        await rerender({ edge: "end" });
        await tick();
        expect(read.axis).toMatchObject({ axisId: "y", edge: "end" });
    });

    it("useChartEmpty follows the data; useChartFormat the root's format", async () => {
        const format: ChartFormat = {
            ticks: (axis) =>
                axis.ticks.map((value) => ({ lines: [String(value)] })),
            value: (_axis, value) => String(value),
        };
        const { read, chart } = draw({ format });
        await tick();
        expect(read.format).toBe(format);
        expect(read.empty).toBe(false);
        chart().data.delete("a");
        chart().data.delete("b");
        await tick();
        expect(read.empty).toBe(true);
    });

    it("useChart follows another model given to the root", async () => {
        const first = createChartModel(LINES);
        const second = createChartModel(LINES);
        const { read, rerender } = draw({ model: first });
        await tick();
        expect(read.model).toBe(first);
        const engine = read.engine;
        await rerender({ model: second });
        await tick();
        expect(read.model).toBe(second);
        expect(read.engine).not.toBe(engine);
        // the runes read the new model's state
        second.run("viewport.zoom", { axisId: "x", domain: [0, 500_000] });
        await tick();
        expect(read.axis).toMatchObject({ zoomed: true });
    });

    it("useChartSeries and useChartLegendItem give the state and the props of the app's own element", async () => {
        const { container, rerender } = draw({ data: createData() });
        await tick();
        const paths = container.querySelectorAll("path[data-index-state]");
        expect(
            [...paths].map((path) => path.getAttribute("data-series-id")),
        ).toEqual(["a", "b"]);
        expect(paths[1]?.getAttribute("data-index-state")).toBe("2");
        const button = container.querySelector(
            "button[data-id]",
        ) as HTMLButtonElement;
        expect(button.getAttribute("data-charts-part")).toBe("legend-item");
        expect(button.getAttribute("data-id")).toBe("b");
        expect(button.getAttribute("aria-pressed")).toBe("true");
        button.click();
        await tick();
        expect(button.getAttribute("aria-pressed")).toBe("false");
        expect(button.hasAttribute("data-hidden")).toBe(true);
        expect(
            container.querySelectorAll("path[data-index-state]"),
        ).toHaveLength(1);
        // another id: the toggle follows it
        await rerender({ legendId: "a" });
        await tick();
        expect(button.getAttribute("data-id")).toBe("a");
        expect(button.getAttribute("data-index-state")).toBe("1");
        expect(button.getAttribute("aria-pressed")).toBe("true");
    });

    it("throw outside Chart.Root: a wiring mistake", () => {
        expect(() => render(RunesOutside)).toThrow(/inside <Chart.Root>/);
    });
});

describe("a command run in the app's effect", () => {
    // the root's listeners run inside the effect that runs the command: they read and write the
    // chart's counters and bound values untracked, so the effect follows only what it reads itself
    // (jsdom does not show the loop a tracked listener made in a browser: the brush-select
    // example's e2e does, examples/svelte)
    it("runs once per change of what the effect reads, and the bound value follows", async () => {
        const runs = { count: 0 };
        const selections: unknown[] = [];
        let chart: ChartContextValue | undefined;
        render(RunesEffectChart, {
            runs,
            capture: (value: ChartContextValue) => {
                chart = value;
            },
            seen: (selection: unknown) => selections.push(selection),
        });
        await tick();
        expect(runs.count).toBe(1);
        chart?.model.run("brush.set", {
            ranges: [{ axisId: "x", range: [10, 12] }],
        });
        await tick();
        expect(runs.count).toBe(2);
        const inside = [10, 11, 12].map((index) => ({ seriesId: "y", index }));
        expect(chart?.model.get("selection")).toEqual(inside);
        expect(selections.at(-1)).toEqual(inside);
    });
});
