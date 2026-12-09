// @vitest-environment node
// Server rendering in Vue (packages/react's tests/server.test.tsx): with no DOM at all, a chart
// given a size renders its structure and nothing throws; without a size it renders its parts with
// nothing drawn, for the client to measure.
import { describe, expect, it, vi } from "vitest";
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";
import { Chart } from "../src/index.ts";
import { createData, LINES } from "./fixtures/chart.ts";

const SIZE = { width: 600, height: 300 };

function render(size?: typeof SIZE) {
    return renderToString(
        createSSRApp({
            render: () =>
                h(
                    Chart.Root,
                    {
                        document: LINES,
                        data: createData(),
                        insets: { top: 10, bottom: 30, start: 50, end: 10 },
                        ...(size ? { initialSize: size } : {}),
                    },
                    () => [
                        h(Chart.Plot, { "aria-label": "Two lines" }, () => [
                            h(Chart.Gridlines, { axisId: "y" }),
                            h(Chart.Series),
                            h(Chart.Axis, { axisId: "x" }),
                            h(Chart.Axis, { axisId: "y" }),
                            h(Chart.Crosshair),
                            h(Chart.Brush),
                            h(Chart.SelectedPoints),
                            h(Chart.FocusIndicator),
                        ]),
                        h(Chart.Tooltip),
                        h(Chart.Legend),
                        h(Chart.LiveRegion, { format: () => "" }),
                    ],
                ),
        }),
    );
}

describe("server rendering", () => {
    it("has no DOM here", () => {
        expect(typeof document).toBe("undefined");
    });

    it("renders the chart's structure at the given size, and nothing throws", async () => {
        const warn = vi.spyOn(console, "warn");
        const html = await render(SIZE);
        expect(html).toContain('data-charts-part="root"');
        expect(html).toContain('aria-label="Two lines"');
        const lines = [
            ...html.matchAll(/data-charts-part="line"[^>]* d="([^"]*)"/g),
        ];
        expect(lines).toHaveLength(2);
        expect(
            [...html.matchAll(/data-charts-part="axis-tick"/g)].length,
        ).toBeGreaterThan(4);
        expect(html).toContain('width="540"');
        expect(warn).not.toHaveBeenCalled();
        warn.mockRestore();
    });

    it("without a size renders the parts with nothing drawn, for the client to measure", async () => {
        const html = await render();
        expect(html).toContain('data-charts-part="plot"');
        expect(html).not.toContain("NaN");
        expect(html).not.toContain('class=""');
        expect(html).toMatch(
            /data-charts-part="plot-clip-rect" x="50" y="10" width="0" height="0"/,
        );
    });
});
