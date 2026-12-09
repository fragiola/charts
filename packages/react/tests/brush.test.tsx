import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Chart, type ChartContextValue } from "../src/index.ts";
import { Capture, createData, fakeHost, LINES } from "./fixtures/chart.tsx";

afterEach(cleanup);

function Brushed(props: { into: { current: ChartContextValue | null } }) {
    return (
        <Chart.Root
            document={LINES}
            data={createData()}
            host={fakeHost()}
            insets={{ start: 40, bottom: 20 }}
        >
            <Chart.Plot>
                <Chart.Brush />
            </Chart.Plot>
            <Capture into={props.into} />
        </Chart.Root>
    );
}

const number = (element: Element | null, name: string) =>
    Number(element?.getAttribute(name));

describe("Chart.Brush", () => {
    it("draws nothing without a brush, a band for one axis and a rectangle for two", () => {
        const into: { current: ChartContextValue | null } = { current: null };
        const { container } = render(<Brushed into={into} />);
        const brush = () =>
            container.querySelector('[data-charts-part="brush"]');
        const model = into.current?.model;
        const engine = into.current?.engine;
        if (!model || !engine) throw new Error("no chart");
        expect(brush()).toBeNull();

        const plot = engine.get("view").plot;
        const [x0, x1] = engine.get("view").axisBy.x?.domain ?? [0, 1];
        const [y0, y1] = engine.get("view").axisBy.y?.domain ?? [0, 1];
        const xRange = [x0 + (x1 - x0) / 4, x0 + (x1 - x0) / 2] as const;
        const yRange = [y0 + (y1 - y0) / 4, y0 + (y1 - y0) / 2] as const;

        // one range on the x axis: a band across the plot's height
        act(() => {
            model.run("brush.set", {
                ranges: [{ axisId: "x", range: xRange }],
            });
        });
        expect(brush()?.getAttribute("data-axis-id")).toBe("x");
        expect(number(brush(), "y")).toBe(plot.y);
        expect(number(brush(), "height")).toBe(plot.height);
        expect(number(brush(), "width")).toBeCloseTo(plot.width / 4);
        const band = number(brush(), "x");

        // a range on each dimension: a rectangle
        act(() => {
            model.run("brush.set", {
                ranges: [
                    { axisId: "x", range: xRange },
                    { axisId: "y", range: yRange },
                ],
            });
        });
        expect(number(brush(), "x")).toBe(band);
        expect(number(brush(), "width")).toBeCloseTo(plot.width / 4);
        expect(number(brush(), "height")).toBeCloseTo(plot.height / 4);
        expect(number(brush(), "y")).toBeGreaterThan(plot.y);

        // the y axis alone: a band across the plot's width
        act(() => {
            model.run("brush.set", {
                ranges: [{ axisId: "y", range: yRange }],
            });
        });
        expect(brush()?.getAttribute("data-axis-id")).toBe("y");
        expect(number(brush(), "x")).toBe(plot.x);
        expect(number(brush(), "width")).toBe(plot.width);

        act(() => {
            model.run("brush.clear", {});
        });
        expect(brush()).toBeNull();
    });
});
