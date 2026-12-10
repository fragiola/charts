import { render } from "@testing-library/svelte";
import { tick } from "svelte";
import { describe, expect, it } from "vitest";
import type { ChartContextValue } from "../src/index.js";
import BasicChart from "./fixtures/basic-chart.svelte";

describe("Chart.Root", () => {
    it("renders a plot with a line per series", async () => {
        let chart: ChartContextValue | undefined;
        const { container } = render(BasicChart, {
            capture: (value: ChartContextValue) => {
                chart = value;
            },
        });
        await tick();
        const root = container.querySelector('[data-charts-part="root"]');
        expect(root).not.toBeNull();
        expect(
            container.querySelectorAll('[data-charts-part="line"]'),
        ).toHaveLength(2);
        expect(chart?.engine.get("view").width).toBe(1000);
    });
});
