// The axes, their ticks and the gridlines, in Svelte (packages/react's tests/parts.test.tsx and
// chart.test.tsx, packages/vue's tests/parts.test.ts): data-* and state per part, edges in ltr and
// rtl, the default ticks with and without a format, the snippets, `useChartAxis`.
import { render } from "@testing-library/svelte";
import { tick } from "svelte";
import { describe, expect, it } from "vitest";
import type {
    ChartAxisState,
    ChartFormat,
    ChartTickFormatter,
} from "../src/index.js";
import AxesChart from "./fixtures/axes-chart.svelte";
import { BARS } from "./fixtures/chart.js";

const part = (container: Element, name: string) => [
    ...container.querySelectorAll(`[data-charts-part="${name}"]`),
];

describe("axes and ticks", () => {
    it("draws the axis' line on its edge, and bare ticks with a mark and no text without a format", async () => {
        const { container } = render(AxesChart, { variant: "default" });
        await tick();
        const [x, y] = part(container, "axis");
        expect(x?.getAttribute("data-axis-id")).toBe("x");
        expect(x?.getAttribute("data-dimension")).toBe("x");
        expect(x?.getAttribute("data-edge")).toBe("bottom");
        expect(y?.getAttribute("data-edge")).toBe("start");
        const line = x?.querySelector('[data-charts-part="axis-line"]');
        expect(line?.getAttribute("y1")).toBe("380");
        expect(line?.getAttribute("x1")).toBe("40");
        expect(line?.getAttribute("x2")).toBe("1000");
        expect(line?.getAttribute("data-axis-id")).toBe("x");
        const ticks = x?.querySelectorAll('[data-charts-part="axis-tick"]');
        expect(ticks?.length).toBeGreaterThan(1);
        expect(ticks?.[0]?.getAttribute("transform")).toMatch(
            /^translate\([\d.]+ 380\)$/,
        );
        expect(ticks?.[0]?.hasAttribute("data-value")).toBe(true);
        expect(part(container, "axis-tick-mark").length).toBeGreaterThan(1);
        expect(part(container, "axis-tick-label")).toHaveLength(0);
        expect(container.textContent?.trim()).toBe("");
        expect(container.querySelector("[class]")).toBeNull();
    });

    it("labels the default ticks with the root's format", async () => {
        const format: ChartFormat = {
            ticks: (axis) =>
                axis.ticks.map((entry) => ({ lines: [`v${entry.value}`] })),
            value: () => "",
        };
        const { container } = render(AxesChart, {
            variant: "default",
            root: { format },
        });
        await tick();
        const labels = part(container, "axis-tick-label");
        expect(labels.length).toBeGreaterThan(1);
        expect(labels[0]?.textContent).toMatch(/^v/);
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
        const { container } = render(AxesChart, {
            variant: "format",
            document: BARS,
            format,
        });
        await tick();
        const labels = part(container, "axis-tick-label");
        expect(labels.map((label) => label.textContent)).toEqual([
            "jantwo",
            "febtwo",
            "martwo",
        ]);
        const lines = part(container, "axis-tick-label-line");
        expect(lines).toHaveLength(6);
        expect(lines[1]?.getAttribute("dy")).toMatch(/em$/);
        expect(seen.at(-1)).toEqual({ categories: ["jan", "feb", "mar"] });
    });

    it("points marks and labels away from the plot on every edge, mirrored in rtl", async () => {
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
        const ltr = render(AxesChart, { variant: "edges" });
        await tick();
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
        const rtl = render(AxesChart, {
            variant: "edges",
            root: { dir: "rtl" },
        });
        await tick();
        expect(read(rtl.container, "start")).toEqual([
            "6",
            "0",
            "8",
            "0",
            "end",
            "middle",
        ]);
    });

    it("gives the children snippet each tick and the axis, and takes the offset and the mark's length", async () => {
        const { container } = render(AxesChart, { variant: "custom" });
        await tick();
        const [first] = part(container, "axis-tick");
        expect(first?.getAttribute("data-edge-seen")).toBe("bottom");
        const [mark] = part(container, "axis-tick-mark");
        const [label] = part(container, "axis-tick-label");
        expect(mark?.getAttribute("y2")).toBe("10");
        expect(label?.getAttribute("y")).toBe("3");
        expect(label?.textContent).toBe("t");
    });

    it("draws a gridline across the plot at each tick, the group on no edge, a class per line", async () => {
        const { container } = render(AxesChart, { variant: "gridlines" });
        await tick();
        const [group] = part(container, "gridlines");
        expect(group?.getAttribute("data-axis-id")).toBe("y");
        expect(group?.getAttribute("data-dimension")).toBe("y");
        expect(group?.hasAttribute("data-edge")).toBe(false);
        const lines = part(container, "gridline");
        expect(lines.length).toBeGreaterThan(1);
        expect(lines[0]?.getAttribute("x1")).toBe("40");
        expect(lines[0]?.getAttribute("x2")).toBe("1000");
        expect(lines[0]?.getAttribute("data-dimension")).toBe("y");
        expect(lines[0]?.getAttribute("class")).toBe("grid-y");
    });

    it("renders through the render snippet, with class and style functions of the state", async () => {
        const { container } = render(AxesChart, { variant: "render" });
        await tick();
        const [axis] = part(container, "axis");
        expect(axis?.getAttribute("data-own")).toBe("x");
        expect(axis?.getAttribute("class")).toBe("axis-bottom");
        expect(axis?.getAttribute("style")).toContain("--edge: bottom");
        const [line] = part(container, "axis-line");
        expect(line?.getAttribute("class")).toBe("line");
        expect(part(container, "axis-tick")).toHaveLength(0);
    });
});

describe("useChartAxis", () => {
    it("gives an axis' state and its data-* for the app's own element", async () => {
        const seen: ChartAxisState[] = [];
        const { container } = render(AxesChart, { variant: "rune", seen });
        await tick();
        const [own] = part(container, "own-axis");
        expect(own?.getAttribute("data-axis-id")).toBe("y");
        expect(own?.getAttribute("data-dimension")).toBe("y");
        expect(own?.getAttribute("data-edge")).toBe("end");
        const state = seen.at(-1);
        expect(state?.edge).toBe("end");
        expect(state?.direction).toBe("ltr");
        expect(state?.edgePosition).toBe(1000);
        expect(state?.ticks.length).toBeGreaterThan(1);
        expect(state?.axis?.axisId).toBe("y");
    });
});
