// What a change renders again in Svelte (packages/react's render-count tests, packages/vue's
// tests/render-counts.test.ts): a hover renders the crosshair and the tooltip and none of the
// series, the axes or the legend; a zoom renders the series and the axis again, not the legend;
// a collection creates an item once per entity it keeps. A part "renders again" when it gives its
// `render` snippet new props (tests/fixtures/counts-probe.svelte: an effect that reads them).
import { render } from "@testing-library/svelte";
import { tick } from "svelte";
import { describe, expect, it } from "vitest";
import type { ChartContextValue, ChartDocument } from "../src/index.js";
import { BARS, createData, LINES } from "./fixtures/chart.js";
import CountsChart from "./fixtures/counts-chart.svelte";

function draw(document: ChartDocument) {
    const counts: Record<string, number> = {};
    let chart: ChartContextValue | undefined;
    render(CountsChart, {
        document,
        data: createData(),
        counted: (name: string) => {
            counts[name] = (counts[name] ?? 0) + 1;
        },
        capture: (value: ChartContextValue) => {
            chart = value;
        },
    });
    return {
        counts,
        chart: () => {
            if (!chart) throw new Error("no chart");
            return chart;
        },
    };
}

describe("render counts", () => {
    it("a pointer move renders the crosshair and the tooltip only; a zoom renders the series", async () => {
        const { counts, chart } = draw(LINES);
        await tick();
        const settled = { ...counts };
        // the mount renders a part once unsized and once measured; each item is created once
        expect(settled.line).toBeGreaterThanOrEqual(2);
        expect(settled["series-item"]).toBe(2);
        expect(settled["legend-item"]).toBe(2);
        chart().engine.run("hover-at", { x: 500, y: 190 });
        await tick();
        chart().engine.run("hover-at", { x: 520, y: 190 });
        await tick();
        expect(counts.crosshair ?? 0).toBeGreaterThan(settled.crosshair ?? 0);
        expect(counts.tooltip ?? 0).toBeGreaterThan(settled.tooltip ?? 0);
        expect(counts.line).toBe(settled.line);
        expect(counts.axis).toBe(settled.axis);
        expect(counts.legend).toBe(settled.legend);
        expect(counts["series-item"]).toBe(settled["series-item"]);
        expect(counts["tick-item"]).toBe(settled["tick-item"]);
        expect(counts["legend-item"]).toBe(settled["legend-item"]);
        chart().model.run("viewport.zoom", {
            axisId: "x",
            domain: [0, 500_000],
        });
        await tick();
        expect(counts.line).toBe((settled.line ?? 0) + 2);
        expect(counts.axis).toBe((settled.axis ?? 0) + 1);
        expect(counts.legend).toBe(settled.legend);
        // the same series: their items are kept
        expect(counts["series-item"]).toBe(settled["series-item"]);
        expect(counts["legend-item"]).toBe(settled["legend-item"]);
    });

    it("a hover renders only the bars whose state it changes, and creates no bar again", async () => {
        const { counts, chart } = draw(BARS);
        await tick();
        const settled = { ...counts };
        expect(settled["bar-item"]).toBe(6);
        expect(settled.bar).toBeGreaterThanOrEqual(6);
        chart().engine.run("hover-at", { x: 500, y: 300 });
        await tick();
        expect(chart().engine.get("hover")?.target).toBeTruthy();
        // the hovered bar only: its `data-hovered`
        expect((counts.bar ?? 0) - (settled.bar ?? 0)).toBe(1);
        expect(counts["bar-item"]).toBe(settled["bar-item"]);
        expect(counts.legend).toBe(settled.legend);
        expect(counts["legend-item"]).toBe(settled["legend-item"]);
    });
});
