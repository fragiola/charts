import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Chart, type ChartContextValue } from "../src/index.ts";
import {
    BARS,
    Capture,
    createData,
    fakeHost,
    LINES,
} from "./fixtures/chart.tsx";

afterEach(cleanup);

function Brushed(props: {
    into: { current: ChartContextValue | null };
    rectangle?: boolean;
}) {
    return (
        <Chart.Root
            document={LINES}
            data={createData()}
            host={fakeHost()}
            insets={{ start: 40, bottom: 20 }}
            {...(props.rectangle
                ? { brushAxisIds: ["x", "y"], dragAction: "brush" as const }
                : {})}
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

    it("draws a range on a band axis, in band places", () => {
        const into: { current: ChartContextValue | null } = { current: null };
        const { container } = render(
            <Chart.Root
                document={BARS}
                data={createData()}
                host={fakeHost()}
                insets={{ start: 40, bottom: 20 }}
            >
                <Chart.Plot>
                    <Chart.Brush />
                </Chart.Plot>
                <Capture into={into} />
            </Chart.Root>,
        );
        const model = into.current?.model;
        const engine = into.current?.engine;
        if (!model || !engine) throw new Error("no chart");
        act(() => {
            model.run("brush.set", {
                ranges: [{ axisId: "x", range: [1, 2] }],
            });
        });
        const brush = container.querySelector('[data-charts-part="brush"]');
        expect(brush?.getAttribute("data-axis-id")).toBe("x");
        const scale = engine.get("view").axisBy.x?.scale;
        if (scale?.kind !== "band") throw new Error("no band axis");
        // the second band's step: from its start to the third band's start
        expect(number(brush, "x")).toBeCloseTo(scale.position(1), 6);
        expect(number(brush, "width")).toBeCloseTo(scale.step, 6);
        expect(number(brush, "width")).toBeGreaterThan(0);
    });

    it("a drag draws a rectangle when the root brushes an x and a y axis", () => {
        const into: { current: ChartContextValue | null } = { current: null };
        const { container } = render(<Brushed into={into} rectangle />);
        const plot = container.querySelector(
            '[data-charts-part="plot"]',
        ) as Element;
        const model = into.current?.model;
        if (!model) throw new Error("no chart");
        // jsdom has no layout: the plot's box is at (0, 0), so client pixels are the plot's
        const pointer = (type: string, clientX: number, clientY: number) =>
            plot.dispatchEvent(
                Object.assign(new Event(type, { bubbles: true }), {
                    pointerId: 1,
                    pointerType: "mouse",
                    button: 0,
                    clientX,
                    clientY,
                    shiftKey: false,
                    ctrlKey: false,
                    metaKey: false,
                }),
            );
        act(() => {
            pointer("pointerdown", 200, 100);
            pointer("pointermove", 500, 250);
            pointer("pointerup", 500, 250);
        });
        const brush = container.querySelector('[data-charts-part="brush"]');
        expect(model.get("brush")?.ranges.map((range) => range.axisId)).toEqual(
            ["x", "y"],
        );
        expect(number(brush, "x")).toBeCloseTo(200);
        expect(number(brush, "y")).toBeCloseTo(100);
        expect(number(brush, "width")).toBeCloseTo(300);
        expect(number(brush, "height")).toBeCloseTo(150);
        // zooming to it is the app's command
        act(() => {
            model.run("viewport.fit", { to: "brush" });
            model.run("brush.clear", {});
        });
        expect(Object.keys(model.get("viewport")).sort()).toEqual(["x", "y"]);
        expect(
            container.querySelector('[data-charts-part="brush"]'),
        ).toBeNull();
    });
});
