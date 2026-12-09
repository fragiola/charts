// @vitest-environment node
// Server rendering (Issue #11): with no DOM at all, a chart given a size renders its structure
// (the plot, the axes' ticks, the series' paths) and nothing throws; without a size it renders
// its parts with nothing drawn, for the client to measure.
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ChartCanvas, ChartCrosshairCanvas } from "../src/canvas.ts";
import { Chart, type Tick } from "../src/index.ts";
import { ChartWebgl } from "../src/webgl.ts";
import { BARS, createData, LINES } from "./fixtures/chart.tsx";

const line = () => <Chart.Line />;
const bars = () => <Chart.Bars />;
const tick = (entry: Tick) => (
    <Chart.AxisTick tick={entry}>
        <text>{entry.value}</text>
    </Chart.AxisTick>
);
const SIZE = { width: 600, height: 300 };
const INSETS = { top: 10, bottom: 30, start: 50, end: 10 };

function Lines(props: { size?: typeof SIZE; dir?: "ltr" | "rtl" }) {
    return (
        <Chart.Root
            document={LINES}
            data={createData()}
            insets={INSETS}
            dir={props.dir}
            {...(props.size ? { initialSize: props.size } : {})}
        >
            <Chart.Plot aria-label="Two lines">
                <Chart.Gridlines axisId="y" />
                <Chart.Series>{line}</Chart.Series>
                <Chart.Axis axisId="x">
                    <Chart.AxisTicks>{tick}</Chart.AxisTicks>
                </Chart.Axis>
                <Chart.Axis axisId="y">
                    <Chart.AxisTicks>{tick}</Chart.AxisTicks>
                </Chart.Axis>
                <Chart.Crosshair />
                <Chart.Brush />
                <Chart.SelectedPoints />
                <Chart.FocusIndicator />
            </Chart.Plot>
            <Chart.Tooltip>{() => null}</Chart.Tooltip>
            <Chart.Legend>
                {(series) => <Chart.LegendItem seriesId={series.id} />}
            </Chart.Legend>
            <Chart.LiveRegion format={() => ""} />
        </Chart.Root>
    );
}

/** Every `d` of the series' lines, and every tick's place along an axis. */
function drawn(html: string) {
    return {
        lines: [
            ...html.matchAll(/data-charts-part="line"[^>]* d="([^"]*)"/g),
        ].map((match) => match[1] ?? ""),
        ticks: [...html.matchAll(/data-charts-part="axis-tick"/g)].length,
    };
}

describe("server rendering", () => {
    it("has no DOM here", () => {
        expect(typeof document).toBe("undefined");
        expect(typeof window).toBe("undefined");
    });

    it("renders the chart's structure at the given size, and nothing throws", () => {
        const error = vi.spyOn(console, "error");
        const html = renderToString(<Lines size={SIZE} />);
        expect(html).toContain('data-charts-part="root"');
        expect(html).toContain('data-charts-part="plot"');
        expect(html).toContain('aria-label="Two lines"');
        const { lines, ticks } = drawn(html);
        expect(lines).toHaveLength(2);
        for (const path of lines) expect(path.startsWith("M")).toBe(true);
        expect(ticks).toBeGreaterThan(4);
        // inside the insets of the given size: the plot's clip is 540 × 260 at (50, 10)
        expect(html).toMatch(
            /data-charts-part="plot-clip-rect" x="50" y="10" width="540" height="260"/,
        );
        // the first point of the first line is at the plot's left edge
        expect(lines[0]).toMatch(/^M50,/);
        expect(html).toContain('data-charts-part="legend-item"');
        expect(error).not.toHaveBeenCalled();
        error.mockRestore();
    });

    it("mirrors the inline axis for a right-to-left page", () => {
        const html = renderToString(<Lines size={SIZE} dir="rtl" />);
        // start is on the right: the plot begins after the `end` inset, and time runs leftwards
        expect(html).toMatch(/data-charts-part="plot-clip-rect" x="10" y="10"/);
        expect(drawn(html).lines[0]).toMatch(/^M550,/);
    });

    it("without a size renders the parts with nothing drawn, for the client to measure", () => {
        const error = vi.spyOn(console, "error");
        const html = renderToString(<Lines />);
        expect(html).toContain('data-charts-part="plot"');
        expect(html).not.toContain("NaN");
        expect(html).toMatch(
            /data-charts-part="plot-clip-rect" x="50" y="10" width="0" height="0"/,
        );
        expect(error).not.toHaveBeenCalled();
        error.mockRestore();
    });

    it("renders bars on a band axis", () => {
        const html = renderToString(
            <Chart.Root document={BARS} data={createData()} initialSize={SIZE}>
                <Chart.Plot>
                    <Chart.Series>{bars}</Chart.Series>
                    <Chart.Axis axisId="x" />
                </Chart.Plot>
            </Chart.Root>,
        );
        expect([...html.matchAll(/data-charts-part="bar"/g)]).toHaveLength(6);
        expect(html).not.toContain("NaN");
    });

    it("renders the painters' canvases as empty elements: they paint on the client", () => {
        const error = vi.spyOn(console, "error");
        const html = renderToString(
            <Chart.Root document={LINES} data={createData()} initialSize={SIZE}>
                <ChartCanvas />
                <ChartWebgl />
                <Chart.Plot />
                <ChartCrosshairCanvas />
            </Chart.Root>,
        );
        expect([...html.matchAll(/<canvas/g)]).toHaveLength(3);
        expect(html).toContain('data-charts-part="crosshair-canvas"');
        expect(error).not.toHaveBeenCalled();
        error.mockRestore();
    });
});
