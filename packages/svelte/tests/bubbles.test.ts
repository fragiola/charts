// Bubbles in the Svelte parts, as packages/react's tests/bubbles.test.tsx checks them:
// `Chart.Point` takes a sized scatter's radius from its datum, and `Chart.FocusIndicator` circles
// a focused bubble at its radius.
import { render } from "@testing-library/svelte";
import { tick } from "svelte";
import { describe, expect, it } from "vitest";
import type { SeriesSpec } from "../src/index.js";
import BubblesChart from "./fixtures/bubbles-chart.svelte";

const COUNTRIES = [
    { income: 1, life: 60, people: 400 },
    { income: 4, life: 70, people: 100 },
    { income: 9, life: 80, people: 0 },
];
const BUBBLES: readonly SeriesSpec[] = [
    { kind: "scatter", x: "income", y: "life", size: "people" },
];

const part = (container: Element, name: string) => [
    ...container.querySelectorAll(`[data-charts-part="${name}"]`),
];

const key = (element: Element, name: string) =>
    element.dispatchEvent(
        new KeyboardEvent("keydown", {
            key: name,
            bubbles: true,
            cancelable: true,
        }),
    );

const draw = (scene: "points" | "half" | "focus") =>
    render(BubblesChart, { scene, rows: COUNTRIES, series: BUBBLES });

describe("a bubble series' parts", () => {
    it("Chart.Point draws each bubble at its own radius, none for a size of 0; the app's r wins", async () => {
        const { container } = draw("points");
        await tick();
        expect(
            part(container, "point").map((point) => point.getAttribute("r")),
        ).toEqual(["24", "13"]);
        const half = draw("half");
        await tick();
        expect(
            part(half.container, "point").map((point) =>
                point.getAttribute("r"),
            ),
        ).toEqual(["12", "6.5"]);
    });

    it("Chart.FocusIndicator circles a focused bubble at its radius", async () => {
        const { container } = draw("focus");
        await tick();
        const plot = part(container, "plot")[0] as SVGSVGElement;
        plot.focus();
        await tick();
        key(plot, "ArrowRight");
        await tick();
        key(plot, "Enter");
        await tick();
        const ring = part(container, "focus-indicator")[0];
        expect(ring?.getAttribute("data-level")).toBe("point");
        expect(ring?.getAttribute("r")).toBe("24");
    });
});
