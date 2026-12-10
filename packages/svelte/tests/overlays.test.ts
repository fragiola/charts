// The overlay parts in Svelte (packages/vue's parts and a11y tests of the same parts): the
// crosshair and its line and markers, the tooltip, the focus indicator, the brush and its handles,
// and the hover and brush runes.
import { fireEvent, render } from "@testing-library/svelte";
import { tick } from "svelte";
import { describe, expect, it } from "vitest";
import type { ChartContextValue, ChartFormat } from "../src/index.js";
import OverlaysChart from "./fixtures/overlays-chart.svelte";

type Scene =
    | "hover"
    | "snippets"
    | "focus"
    | "brush"
    | "focusable-brush"
    | "runes";

function draw(
    scene: Scene,
    props: { format?: ChartFormat; seen?: unknown[] } = {},
) {
    let chart: ChartContextValue | undefined;
    const result = render(OverlaysChart, {
        scene,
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

const part = (container: Element, name: string) => [
    ...container.querySelectorAll(`[data-charts-part="${name}"]`),
];
const number = (element: Element | undefined, name: string) =>
    Number(element?.getAttribute(name));

const FORMAT: ChartFormat = {
    ticks: (axis) => axis.ticks.map((tick) => ({ lines: [String(tick)] })),
    value: (_axis, value) => `v${Math.round(value)}`,
};

describe("the crosshair and the tooltip", () => {
    it("render only while the pointer is over the plot, on the point under it", async () => {
        const { container, chart } = draw("hover");
        await tick();
        expect(part(container, "crosshair")).toHaveLength(0);
        expect(part(container, "tooltip")).toHaveLength(0);
        chart().engine.run("hover-at", { x: 500, y: 190 });
        await tick();
        const target = chart().engine.get("hover")?.target;
        expect(target).toBeTruthy();
        const [crosshair] = part(container, "crosshair");
        expect(crosshair?.getAttribute("pointer-events")).toBe("none");
        expect(crosshair?.getAttribute("data-scope")).toBe("point");
        expect(crosshair?.hasAttribute("data-targeted")).toBe(true);
        const [marker] = part(container, "crosshair-marker");
        expect(marker?.getAttribute("cx")).toBe(String(target?.px));
        expect(marker?.getAttribute("r")).toBe("4");
        expect(marker?.getAttribute("data-series-id")).toBe(target?.seriesId);
        expect(part(container, "crosshair-line")).toHaveLength(1);
        const [tooltip] = part(container, "tooltip") as HTMLElement[];
        expect(tooltip?.style.transform).toBe(
            `translate(${Math.round(target?.px ?? 0)}px, ${Math.round(target?.py ?? 0)}px)`,
        );
        expect(tooltip?.style.pointerEvents).toBe("none");
        expect(tooltip?.getAttribute("data-side")).toBe("right");
        expect(tooltip?.getAttribute("data-align")).toBe("center");
        expect(tooltip?.getAttribute("data-series-id")).toBe(target?.seriesId);
        // no format: the series' id and no value
        expect(part(container, "tooltip-label")[0]?.textContent).toBe(
            target?.seriesId,
        );
        expect(part(container, "tooltip-value")).toHaveLength(0);
        expect(part(container, "tooltip-title")).toHaveLength(0);
        chart().engine.run("clear-hover");
        await tick();
        expect(part(container, "crosshair")).toHaveLength(0);
        expect(part(container, "tooltip")).toHaveLength(0);
    });

    it("writes the values with the root's format", async () => {
        const { container, chart } = draw("hover", { format: FORMAT });
        await tick();
        chart().engine.run("hover-at", { x: 500, y: 190 });
        await tick();
        expect(part(container, "tooltip-title")[0]?.textContent).toMatch(
            /^v-?\d+$/,
        );
        expect(part(container, "tooltip-value")[0]?.textContent).toMatch(
            /^v-?\d+$/,
        );
        expect(
            part(container, "tooltip-marker")[0]?.getAttribute("aria-hidden"),
        ).toBe("true");
    });

    it("draws a line per axis with its value in its state; the snippets get the state", async () => {
        const seen: unknown[] = [];
        const { container, chart } = draw("snippets", { seen });
        await tick();
        chart().engine.run("hover-at", { x: 500, y: 190 });
        await tick();
        const [crosshair] = part(container, "crosshair");
        expect(crosshair?.getAttribute("data-scope")).toBe("axis");
        const lines = part(container, "crosshair-line");
        expect(
            lines.map((line) => line.getAttribute("data-dimension")),
        ).toEqual(["x", "y"]);
        expect(lines[0]?.getAttribute("x1")).toBe(lines[0]?.getAttribute("x2"));
        expect(lines[1]?.getAttribute("y1")).toBe(lines[1]?.getAttribute("y2"));
        // the render snippet: the part's props and its state; class and style from the state
        expect(lines[0]?.getAttribute("data-own")).toBe("x");
        expect(lines[0]?.getAttribute("class")).toBe("at-x");
        expect(lines[0]?.getAttribute("style")).toMatch(/opacity: (1|0\.5)/);
        expect(seen.at(-1)).toBeGreaterThan(0);
        expect(part(container, "count")[0]?.textContent).toBe("2");
        const tooltip = part(container, "tooltip")[0];
        expect(tooltip?.getAttribute("data-scope")).toBe("axis");
        expect(tooltip?.textContent?.trim()).toMatch(/^[ab]:a,b$/);
    });
});

describe("Chart.FocusIndicator", () => {
    it("shows on the series, then on the point, while focus is visible", async () => {
        const { container } = draw("focus");
        await tick();
        const plot = part(container, "plot")[0] as SVGSVGElement;
        plot.focus();
        await tick();
        expect(part(container, "focus-indicator")).toHaveLength(0);
        await fireEvent.keyDown(plot, { key: "ArrowRight" });
        await tick();
        const [box] = part(container, "focus-indicator");
        expect(box?.tagName).toBe("rect");
        expect(box?.getAttribute("data-level")).toBe("series");
        expect(box?.getAttribute("data-series-id")).toBe("a");
        expect(box?.hasAttribute("data-index")).toBe(false);
        expect(number(box, "width")).toBeGreaterThan(0);
        expect(box?.getAttribute("class")).toBe("ring");
        expect(box?.getAttribute("pointer-events")).toBe("none");
        await fireEvent.keyDown(plot, { key: "Enter" });
        await tick();
        const [indicator] = part(container, "focus-indicator");
        expect(indicator?.tagName).toBe("circle");
        expect(indicator?.getAttribute("data-level")).toBe("point");
        expect(indicator?.getAttribute("data-index")).toBe("0");
        expect(indicator?.getAttribute("r")).toBe("5");
    });
});

describe("the brush and its handles", () => {
    it("renders a handle on each end while there is a brush, as sliders", async () => {
        const { container, chart } = draw("brush");
        await tick();
        expect(part(container, "brush")).toHaveLength(0);
        expect(part(container, "brush-handle")).toHaveLength(0);
        chart().model.run("brush.set", {
            ranges: [{ axisId: "x", range: [200_000, 400_000] }],
        });
        await tick();
        const [brush] = part(container, "brush");
        const [start, end] = part(container, "brush-handle");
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
        chart().model.run("brush.clear", {});
        await tick();
        expect(part(container, "brush")).toHaveLength(0);
        expect(part(container, "brush-handle")).toHaveLength(0);
    });

    it("a handle's keys move its end and never reach the plot", async () => {
        const { container, chart } = draw("brush");
        await tick();
        chart().model.run("brush.set", {
            ranges: [{ axisId: "x", range: [200_000, 400_000] }],
        });
        await tick();
        const end = part(container, "brush-handle")[1] as Element;
        await fireEvent.keyDown(end, { key: "ArrowRight" });
        await tick();
        const range = chart().model.get("brush")?.ranges[0]?.range;
        expect(range?.[0]).toBe(200_000);
        expect(range?.[1]).toBeGreaterThan(400_000);
        expect(Number(end.getAttribute("aria-valuenow"))).toBe(range?.[1]);
        expect(chart().model.get("focused-point")).toBeNull();
    });

    it("with `focusable`, the body is a slider whose keys move it", async () => {
        const { container, chart } = draw("focusable-brush");
        await tick();
        chart().model.run("brush.set", {
            ranges: [{ axisId: "x", range: [200_000, 400_000] }],
        });
        await tick();
        const [brush] = part(container, "brush");
        if (!brush) throw new Error("no brush");
        expect(brush.getAttribute("role")).toBe("slider");
        expect(brush.getAttribute("tabindex")).toBe("0");
        expect(brush.getAttribute("aria-valuemax")).toBe("799000");
        expect(brush.getAttribute("aria-valuetext")).toBe("200000 on");
        await fireEvent.keyDown(brush, { key: "End" });
        await tick();
        expect(chart().model.get("brush")?.ranges[0]?.range[1]).toBe(999_000);
    });
});

describe("the hover and brush runes", () => {
    it("follow the engine's hover and the model's brush", async () => {
        const { getByTestId, chart } = draw("runes");
        await tick();
        expect(getByTestId("hover").textContent).toBe("none");
        expect(getByTestId("points").textContent).toBe("0");
        expect(getByTestId("brush").textContent).toBe("none");
        chart().engine.run("hover-at", { x: 500, y: 190 });
        await tick();
        expect(getByTestId("hover").textContent).toBe(
            chart().engine.get("hover")?.target?.seriesId,
        );
        expect(Number(getByTestId("points").textContent)).toBeGreaterThan(0);
        chart().model.run("brush.set", {
            ranges: [{ axisId: "x", range: [200_000, 400_000] }],
        });
        await tick();
        expect(getByTestId("brush").textContent).toBe("x");
        chart().engine.run("clear-hover");
        chart().model.run("brush.clear", {});
        await tick();
        expect(getByTestId("hover").textContent).toBe("none");
        expect(getByTestId("brush").textContent).toBe("none");
    });
});
