// Bubbles in the React parts (Epic #62, Issue #59): `Chart.Point` takes a sized scatter's radius
// from its datum, `Chart.FocusIndicator` circles a focused bubble at its radius, and the tooltip's
// values carry its size.
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { chartFormat } from "../src/format.ts";
import {
    Chart,
    type ChartContextValue,
    type SeriesSpec,
} from "../src/index.ts";
import { Capture, fakeHost } from "./fixtures/chart.tsx";

afterEach(cleanup);

type Into = { current: ChartContextValue | null };
const HOST = fakeHost();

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

describe("a bubble series' parts", () => {
    it("Chart.Point draws each bubble at its own radius, none for a size of 0; the app's r wins", () => {
        const { container } = render(
            <Chart.Root rows={COUNTRIES} series={BUBBLES} host={HOST}>
                <Chart.Plot>
                    <Chart.Series>{() => <Chart.Points />}</Chart.Series>
                </Chart.Plot>
            </Chart.Root>,
        );
        expect(
            part(container, "point").map((point) => point.getAttribute("r")),
        ).toEqual(["24", "13"]);
        cleanup();
        const own = render(
            <Chart.Root rows={COUNTRIES} series={BUBBLES} host={HOST}>
                <Chart.Plot>
                    <Chart.Series>
                        {() => (
                            <Chart.Points>
                                {(point) => (
                                    <Chart.Point
                                        point={point}
                                        r={(point.r ?? 0) / 2}
                                    />
                                )}
                            </Chart.Points>
                        )}
                    </Chart.Series>
                </Chart.Plot>
            </Chart.Root>,
        );
        expect(
            part(own.container, "point").map((point) =>
                point.getAttribute("r"),
            ),
        ).toEqual(["12", "6.5"]);
    });

    it("Chart.FocusIndicator circles a focused bubble at its radius", () => {
        const { container } = render(
            <Chart.Root rows={COUNTRIES} series={BUBBLES} host={HOST}>
                <Chart.Plot aria-label="Countries">
                    <Chart.FocusIndicator />
                </Chart.Plot>
            </Chart.Root>,
        );
        const plot = part(container, "plot")[0] as SVGSVGElement;
        act(() => plot.focus());
        act(() => {
            fireEvent.keyDown(plot, { key: "ArrowRight" });
        });
        act(() => {
            fireEvent.keyDown(plot, { key: "Enter" });
        });
        const ring = part(container, "focus-indicator")[0];
        expect(ring?.getAttribute("data-level")).toBe("point");
        expect(ring?.getAttribute("r")).toBe("24");
    });

    it("the tooltip's values carry the size", () => {
        const into: Into = { current: null };
        const { container } = render(
            <Chart.Root
                rows={COUNTRIES}
                series={BUBBLES}
                host={HOST}
                format={chartFormat({ locale: "en-US" })}
            >
                <Chart.Plot />
                <Chart.Tooltip />
                <Capture into={into} />
            </Chart.Root>,
        );
        const view = into.current?.engine.get("view").series[0];
        if (!view) throw new Error("no series");
        act(() => {
            into.current?.engine.run("hover-at", {
                x: view.points[2] as number,
                y: view.points[3] as number,
            });
        });
        const values = part(container, "tooltip-value");
        expect(
            values.map((value) => [
                value.getAttribute("data-field"),
                value.textContent,
            ]),
        ).toEqual([
            [null, "70"],
            ["size", "100"],
        ]);
    });
});
