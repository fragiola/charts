// The keyboard and screen reader parts: the plot is one tab stop, the focus indicator follows the
// keyboard, the live region holds only the app's text (throttled), and the data table renders
// only the rows in view (tests/data-table.test.tsx), and the summary is the app's sentence from the
// chart's data.
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import type * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
    type AnnounceFormatter,
    Chart,
    type ChartContextValue,
    useChartSummary,
} from "../src/index.ts";
import { Capture, createData, fakeHost, LINES } from "./fixtures/chart.tsx";

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

const format: AnnounceFormatter = (announcement) =>
    announcement.kind === "focus"
        ? `point ${announcement.position} of ${announcement.count}`
        : announcement.kind === "series"
          ? `series ${announcement.seriesId}, ${announcement.position} of ${announcement.count}, ${announcement.points} points`
          : `[${announcement.kind}]`;

function A11yChart(props: {
    into?: { current: ChartContextValue | null };
    format?: AnnounceFormatter;
    throttleMs?: number;
    data?: ReturnType<typeof createData>;
    announceData?: number | false;
    role?: string;
    children?: React.ReactNode;
    root?: Partial<React.ComponentProps<typeof Chart.Root>>;
}) {
    return (
        <Chart.Root
            document={LINES}
            data={props.data ?? createData()}
            announceData={props.announceData}
            host={fakeHost()}
            insets={{ start: 40, bottom: 20 }}
            {...props.root}
        >
            <Chart.Plot aria-label="Temperature" role={props.role}>
                <Chart.FocusIndicator className="ring" />
            </Chart.Plot>
            {props.children}
            <Chart.LiveRegion
                className="sr-only"
                format={props.format ?? format}
                throttleMs={props.throttleMs}
            />
            {props.into ? <Capture into={props.into} /> : null}
        </Chart.Root>
    );
}

const plotOf = (container: HTMLElement) =>
    container.querySelector('[data-charts-part="plot"]') as SVGSVGElement;
const regionOf = (container: HTMLElement) =>
    container.querySelector('[data-charts-part="live-region"]') as HTMLElement;

describe("Chart.Plot with the keyboard", () => {
    it("is one tab stop, a group named by the app", () => {
        const { container } = render(<A11yChart />);
        const plot = plotOf(container);
        expect(plot.getAttribute("tabindex")).toBe("0");
        expect(plot.getAttribute("role")).toBe("group");
        expect(plot.getAttribute("aria-label")).toBe("Temperature");
    });

    it("takes the app's role instead of its own", () => {
        const { container } = render(<A11yChart role="application" />);
        expect(plotOf(container).getAttribute("role")).toBe("application");
    });

    it("shows the focus indicator on the series, then on the point, as the keys drill in", () => {
        const { container } = render(<A11yChart />);
        const plot = plotOf(container);
        act(() => plot.focus());
        expect(plot.hasAttribute("data-focused")).toBe(true);
        expect(plot.getAttribute("data-focus-level")).toBe("chart");
        expect(
            container.querySelector('[data-charts-part="focus-indicator"]'),
        ).toBeNull();
        act(() => {
            fireEvent.keyDown(plot, { key: "ArrowRight" });
        });
        expect(plot.hasAttribute("data-focus-visible")).toBe(true);
        expect(plot.getAttribute("data-focus-level")).toBe("series");
        // on a series: a rect around the box its data takes in the plot
        const box = container.querySelector(
            '[data-charts-part="focus-indicator"]',
        );
        expect(box?.tagName).toBe("rect");
        expect(box?.getAttribute("data-level")).toBe("series");
        expect(box?.getAttribute("data-series-id")).toBe("a");
        expect(box?.getAttribute("data-series-index")).toBe("1");
        expect(box?.hasAttribute("data-index")).toBe(false);
        // rendered only while something is focused: an attribute that is always there says nothing
        expect(box?.hasAttribute("data-focused")).toBe(false);
        expect(Number(box?.getAttribute("width"))).toBeGreaterThan(0);
        expect(Number(box?.getAttribute("height"))).toBeGreaterThan(0);
        expect(box?.getAttribute("class")).toBe("ring");
        act(() => {
            fireEvent.keyDown(plot, { key: "Enter" });
        });
        expect(plot.getAttribute("data-focus-level")).toBe("point");
        const indicator = container.querySelector(
            '[data-charts-part="focus-indicator"]',
        );
        expect(indicator?.tagName).toBe("circle");
        expect(indicator?.getAttribute("data-level")).toBe("point");
        expect(indicator?.getAttribute("data-series-id")).toBe("a");
        expect(indicator?.getAttribute("data-index")).toBe("0");
        expect(indicator?.getAttribute("class")).toBe("ring");
        act(() => {
            fireEvent.keyDown(plot, { key: "ArrowRight" });
        });
        expect(
            container
                .querySelector('[data-charts-part="focus-indicator"]')
                ?.getAttribute("data-index"),
        ).toBe("1");
        act(() => plot.blur());
        expect(
            container.querySelector('[data-charts-part="focus-indicator"]'),
        ).toBeNull();
        // the focus is the model's: it is still there when the plot gets the keyboard back
        expect(plot.getAttribute("data-focus-level")).toBe("point");
    });

    it("leaves the keys of a control inside the plot to that control", () => {
        const into = { current: null as ChartContextValue | null };
        const { container } = render(
            <Chart.Root
                document={LINES}
                data={createData()}
                host={fakeHost()}
                insets={{ start: 40, bottom: 20 }}
            >
                <Chart.Plot aria-label="Temperature">
                    <foreignObject>
                        <button type="button">Reset</button>
                    </foreignObject>
                </Chart.Plot>
                <Capture into={into} />
            </Chart.Root>,
        );
        const button = container.querySelector("button") as HTMLButtonElement;
        act(() => button.focus());
        // Space, Enter, an arrow and PageDown on the app's button: not the plot's keys
        for (const key of [" ", "Enter", "ArrowRight", "PageDown"]) {
            let prevented = true;
            act(() => {
                prevented = !fireEvent.keyDown(button, { key });
            });
            expect(prevented, key).toBe(false);
        }
        expect(into.current?.model.get("focus")).toEqual({ level: "chart" });
    });

    it("marks the legend item of the focused series, and the legend is a group", () => {
        const { container } = render(
            <A11yChart>
                <Chart.Legend aria-label="Series" />
            </A11yChart>,
        );
        const legend = container.querySelector('[data-charts-part="legend"]');
        expect(legend?.getAttribute("role")).toBe("group");
        const item = (id: string) =>
            container.querySelector(
                `[data-charts-part="legend-item"][data-series-id="${id}"]`,
            );
        const plot = plotOf(container);
        act(() => {
            plot.focus();
            fireEvent.keyDown(plot, { key: "ArrowDown" });
            fireEvent.keyDown(plot, { key: "ArrowDown" });
        });
        expect(item("b")?.hasAttribute("data-focused")).toBe(true);
        expect(item("a")?.hasAttribute("data-focused")).toBe(false);
        act(() => {
            fireEvent.keyDown(plot, { key: "Enter" });
        });
        expect(item("b")?.hasAttribute("data-focused")).toBe(false);
    });

    it("navigates as the root is told: wrapping, remembering, with the app's keys", () => {
        const into = { current: null as ChartContextValue | null };
        const moves: string[] = [];
        const { container } = render(
            <A11yChart
                into={into}
                root={{
                    navigation: { wrap: true, remember: true },
                    keymap: remap,
                    onFocusChange: (focus) => moves.push(focus.level),
                }}
            />,
        );
        const plot = plotOf(container);
        const model = into.current?.model;
        act(() => {
            plot.focus();
            fireEvent.keyDown(plot, { key: "ArrowLeft" });
        });
        // wrapped to the last series
        expect(model?.get("focus")).toMatchObject({ level: "series" });
        expect(model?.get("focus")).not.toMatchObject({ seriesId: "a" });
        act(() => {
            fireEvent.keyDown(plot, { key: "Home" });
            fireEvent.keyDown(plot, { key: "j" });
            fireEvent.keyDown(plot, { key: "ArrowRight" });
            fireEvent.keyDown(plot, { key: "Escape" });
            fireEvent.keyDown(plot, { key: "Enter" });
        });
        expect(model?.get("focus")).toEqual({
            level: "point",
            seriesId: "a",
            index: 1,
        });
        expect(moves).toEqual([
            "series",
            "series",
            "point",
            "point",
            "series",
            "point",
        ]);
        expect(
            into.current?.engine
                .get("keymap")
                .some((entry) => entry.key === "j"),
        ).toBe(true);
    });
});

const remap: NonNullable<React.ComponentProps<typeof Chart.Root>["keymap"]> = (
    defaults,
) => [
    { key: "j", action: "command", command: { command: "focus.in" } },
    ...defaults,
];

describe("Chart.LiveRegion", () => {
    it("is a polite, atomic status holding only the app's text", () => {
        const { container } = render(<A11yChart throttleMs={0} />);
        const region = regionOf(container);
        expect(region.getAttribute("role")).toBe("status");
        expect(region.getAttribute("aria-live")).toBe("polite");
        expect(region.getAttribute("aria-atomic")).toBe("true");
        expect(region.textContent).toBe("");
        const plot = plotOf(container);
        act(() => {
            plot.focus();
            fireEvent.keyDown(plot, { key: "ArrowRight" });
        });
        expect(region.textContent).toBe("series a, 1 of 2, 1000 points");
        act(() => {
            fireEvent.keyDown(plot, { key: "Enter" });
        });
        expect(region.textContent).toBe("point 1 of 1000");
        act(() => {
            fireEvent.keyDown(plot, { key: "Enter" });
        });
        expect(region.textContent).toBe("[selection]");
        act(() => {
            fireEvent.keyDown(plot, { key: "?" });
        });
        expect(region.textContent).toBe("[keymap]");
        act(() => {
            fireEvent.keyDown(plot, { key: "Escape" });
            fireEvent.keyDown(plot, { key: "Escape" });
        });
        expect(region.textContent).toBe("[clear]");
    });

    it("says a repeated sentence again", () => {
        const { container } = render(
            <A11yChart throttleMs={0} format={() => "same"} />,
        );
        const region = regionOf(container);
        const plot = plotOf(container);
        act(() => {
            plot.focus();
            fireEvent.keyDown(plot, { key: "ArrowRight" });
        });
        expect(region.textContent).toBe("same");
        act(() => {
            fireEvent.keyDown(plot, { key: "ArrowRight" });
        });
        // not the same string: an assistive technology would skip an unchanged region
        expect(region.textContent).not.toBe("same");
        expect(region.textContent?.trim()).toBe("same");
    });

    it("the root renders one of its own for `announce`, hidden from sight only", () => {
        const { container } = render(
            <Chart.Root
                document={LINES}
                data={createData()}
                host={fakeHost()}
                announce={format}
            >
                <Chart.Plot aria-label="Temperature" />
            </Chart.Root>,
        );
        const region = regionOf(container);
        expect(region.getAttribute("role")).toBe("status");
        expect(region.style.position).toBe("absolute");
        expect(region.style.overflow).toBe("hidden");
        expect(region.textContent).toBe("");
        const plot = plotOf(container);
        act(() => {
            plot.focus();
            fireEvent.keyDown(plot, { key: "ArrowRight" });
        });
        expect(region.textContent).toBe("series a, 1 of 2, 1000 points");
        // without `announce` the root renders none
        cleanup();
        const bare = render(
            <Chart.Root document={LINES} data={createData()} host={fakeHost()}>
                <Chart.Plot aria-label="Temperature" />
            </Chart.Root>,
        );
        expect(regionOf(bare.container)).toBeNull();
    });

    it("says nothing when the formatter returns an empty string", () => {
        const { container } = render(
            <A11yChart format={() => ""} throttleMs={0} />,
        );
        const plot = plotOf(container);
        act(() => {
            plot.focus();
            fireEvent.keyDown(plot, { key: "ArrowRight" });
        });
        expect(regionOf(container).textContent).toBe("");
    });

    it("throttles a burst: the first at once, the last when it settles", () => {
        vi.useFakeTimers();
        const into = { current: null as ChartContextValue | null };
        const { container } = render(
            <A11yChart throttleMs={300} into={into} />,
        );
        const plot = plotOf(container);
        const region = regionOf(container);
        act(() => {
            plot.focus();
            into.current?.model.run("series.focus", { seriesId: "a" });
            vi.advanceTimersByTime(300);
            fireEvent.keyDown(plot, { key: "Enter" });
        });
        act(() => {
            vi.advanceTimersByTime(300);
        });
        expect(region.textContent).toBe("point 1 of 1000");
        act(() => {
            vi.advanceTimersByTime(300);
            fireEvent.keyDown(plot, { key: "ArrowRight" });
        });
        expect(region.textContent).toBe("point 2 of 1000");
        act(() => {
            for (let i = 0; i < 5; i++) {
                fireEvent.keyDown(plot, { key: "ArrowRight" });
            }
        });
        expect(region.textContent).toBe("point 2 of 1000");
        act(() => {
            vi.advanceTimersByTime(300);
        });
        expect(region.textContent).toBe("point 7 of 1000");
    });

    it("hands appended data to the formatter as a record, and not at all when turned off", () => {
        const data = createData();
        const last = data.get("a")?.x.at(-1) ?? 0;
        const seen: unknown[] = [];
        const { container, unmount } = render(
            <A11yChart
                data={data}
                throttleMs={0}
                format={(announcement) => {
                    seen.push(announcement);
                    return announcement.kind === "data"
                        ? `${announcement.series[0]?.appended} new`
                        : "";
                }}
            />,
        );
        act(() => {
            data.append("a", { x: [last + 1, last + 2], y: [1, 2] });
        });
        expect(regionOf(container).textContent).toBe("2 new");
        expect(seen.at(-1)).toMatchObject({
            kind: "data",
            series: [{ seriesId: "a", appended: 2 }],
        });
        unmount();

        const quiet = render(
            <A11yChart data={data} throttleMs={0} announceData={false} />,
        );
        act(() => {
            data.append("a", { x: [last + 3], y: [3] });
        });
        expect(regionOf(quiet.container).textContent).toBe("");
    });
});

function Summary(props: { id: string; renders: { count: number } }) {
    const summary = useChartSummary();
    props.renders.count++;
    // the app's sentence, from the library's data
    return (
        <p id={props.id}>
            {summary.shown} of {summary.series.length} series, {summary.points}{" "}
            points, {summary.kinds.join(" and ")}
        </p>
    );
}

describe("the summary slot", () => {
    it("the app writes its summary from the chart's data, and the plot is described by it", () => {
        const data = createData();
        const into: { current: ChartContextValue | null } = { current: null };
        const renders = { count: 0 };
        const { container } = render(
            <Chart.Root document={LINES} data={data} host={fakeHost()}>
                <Summary id="summary" renders={renders} />
                <Chart.Plot aria-describedby="summary" />
                <Capture into={into} />
            </Chart.Root>,
        );
        const summary = container.querySelector("#summary");
        expect(summary?.textContent).toBe("2 of 2 series, 2000 points, line");
        expect(
            container
                .querySelector('[data-charts-part="plot"]')
                ?.getAttribute("aria-describedby"),
        ).toBe("summary");
        // the library wrote none of it: the paragraph is the app's own element
        expect(summary?.hasAttribute("data-charts-part")).toBe(false);
        const before = renders.count;
        act(() => {
            into.current?.model.run("series.hide", { seriesId: "b" });
        });
        expect(summary?.textContent).toBe("1 of 2 series, 1000 points, line");
        act(() => {
            data.append("a", { x: [1_000_000], y: [1] });
        });
        expect(summary?.textContent).toBe("1 of 2 series, 1001 points, line");
        // a hover or a focus move is not a change of the summary
        const settled = renders.count;
        expect(settled).toBeGreaterThan(before);
        act(() => {
            into.current?.engine.run("hover-at", { x: 500, y: 190 });
            into.current?.model.run("point.focus", { seriesId: "a", index: 3 });
        });
        expect(renders.count).toBe(settled);
    });
});
