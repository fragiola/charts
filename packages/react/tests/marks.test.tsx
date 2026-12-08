// The layout parts (Q8): `Chart.Marks` and `Chart.Guides` render a layout's marks from the
// engine's layout view, with their state as data-* and no text of their own. The layout is the
// core's test layout: a bar and a dot (the part `"dot"`) per point, a baseline per series.
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { createTestLayout } from "../../core/tests/fixtures/test-layout.ts";
import {
    Chart,
    type ChartContextValue,
    type ChartDocument,
    createChartData,
    type Mark,
} from "../src/index.ts";
import { Capture, fakeHost } from "./fixtures/chart.tsx";

afterEach(cleanup);

const BARS: ChartDocument = {
    version: 1,
    axes: [],
    // a kind that names no axes: the layout places the series (decision 41)
    series: [{ id: "share", kind: "calendar" }],
};

function barsData() {
    const data = createChartData();
    data.set("share", {
        x: Float64Array.of(0, 1, 2),
        y: Float64Array.of(1, 1, 2),
    });
    return data;
}

function Bars(props: {
    into: { current: ChartContextValue | null };
    document?: ChartDocument;
    children?: React.ReactNode;
}) {
    return (
        <Chart.Root
            document={props.document ?? BARS}
            data={barsData()}
            host={fakeHost()}
            layout={createTestLayout()}
        >
            <Chart.Plot>
                <Chart.Guides />
                <Chart.Marks />
                {props.children}
            </Chart.Plot>
            <Capture into={props.into} />
        </Chart.Root>
    );
}

describe("Chart.Marks and Chart.Mark", () => {
    it("renders a path per mark with its shape, part and point as data-*", () => {
        const into = { current: null as ChartContextValue | null };
        const { container } = render(<Bars into={into} />);
        const marks = container.querySelectorAll('[data-charts-part="mark"]');
        expect(marks).toHaveLength(6);
        expect(marks[0]?.getAttribute("data-shape")).toBe("rect");
        expect(marks[0]?.getAttribute("data-series-id")).toBe("share");
        expect(marks[0]?.hasAttribute("data-part")).toBe(false);
        expect(marks[1]?.getAttribute("data-shape")).toBe("circle");
        expect(marks[1]?.getAttribute("data-part")).toBe("dot");
        expect(marks[5]?.getAttribute("data-index")).toBe("2");
        expect(marks[0]?.getAttribute("d")).toMatch(/^M.*Z$/);
        expect(container.textContent).toBe("");
    });

    it("fills a polygon even-odd, as the canvas and WebGL do, and leaves other shapes as they were", () => {
        const into = { current: null as ChartContextValue | null };
        const square = (x: number, size: number) =>
            Float64Array.of(x, x, x + size, x, x + size, x + size, x, x + size);
        const polygon: Mark = {
            seriesId: "share",
            index: 0,
            shape: { type: "polygon", rings: [square(0, 40), square(10, 20)] },
            x: 20,
            y: 20,
            value: 1,
        };
        const { container } = render(
            <Bars into={into}>
                <svg aria-hidden="true">
                    <Chart.Mark mark={polygon} data-testid="polygon" />
                </svg>
            </Bars>,
        );
        expect(
            container
                .querySelector('[data-testid="polygon"]')
                ?.getAttribute("fill-rule"),
        ).toBe("evenodd");
        const rects = container.querySelectorAll('[data-shape="rect"]');
        expect(rects[0]?.getAttribute("fill-rule")).toBeNull();
    });

    it("shows selection, hover, focus and explosion as data-* from the model and engine", () => {
        const into = { current: null as ChartContextValue | null };
        // the explosion comes with the document: its command belongs to a family (not in v1)
        const { container } = render(
            <Bars
                into={into}
                document={{
                    ...BARS,
                    exploded: [{ seriesId: "share", index: 2 }],
                }}
            />,
        );
        const chart = into.current as ChartContextValue;
        const second = chart.engine
            .get("view")
            .layout?.marks.find((mark) => mark.index === 1 && !mark.part);
        act(() => {
            chart.model.run("selection.set", {
                points: [{ seriesId: "share", index: 1 }],
            });
            chart.model.run("point.focus", { seriesId: "share", index: 0 });
            // the middle of the second bar
            chart.engine.run("hover-at", {
                x: second?.x ?? Number.NaN,
                y: second?.y ?? Number.NaN,
            });
        });
        const mark = (index: number) =>
            container.querySelector(
                `[data-charts-part="mark"][data-index="${index}"]:not([data-part])`,
            );
        expect(mark(1)?.hasAttribute("data-selected")).toBe(true);
        expect(mark(1)?.hasAttribute("data-hovered")).toBe(true);
        expect(mark(2)?.hasAttribute("data-exploded")).toBe(true);
        expect(mark(0)?.hasAttribute("data-focused")).toBe(true);
        expect(mark(0)?.hasAttribute("data-selected")).toBe(false);
    });

    it("filters by series and selection, and calls the app's children per mark", () => {
        const into = { current: null as ChartContextValue | null };
        const seen: Mark[] = [];
        const { container } = render(
            <Bars into={into}>
                <Chart.Marks selected data-testid="selected">
                    {(mark) => {
                        seen.push(mark);
                        return <Chart.Mark mark={mark} className="ring" />;
                    }}
                </Chart.Marks>
            </Bars>,
        );
        const layer = container.querySelector('[data-testid="selected"]');
        expect(layer?.children).toHaveLength(0);
        act(() => {
            into.current?.model.run("selection.set", {
                points: [{ seriesId: "share", index: 2 }],
            });
        });
        // the selected point's mark: its first in drawing order (the bar)
        expect(layer?.children).toHaveLength(1);
        expect(layer?.firstElementChild?.getAttribute("class")).toBe("ring");
        expect(seen.at(-1)?.index).toBe(2);
    });
});

describe("Chart.Guides", () => {
    it("renders the layout's guides, filtered by kind, with their series as data-*", () => {
        const into = { current: null as ChartContextValue | null };
        const { container } = render(
            <Bars into={into}>
                <Chart.Guides kind="baseline" data-testid="baselines" />
            </Bars>,
        );
        expect(
            container.querySelectorAll(
                '[data-testid="baselines"] [data-charts-part="guide"]',
            ),
        ).toHaveLength(1);
        expect(
            container.querySelector(
                '[data-kind="baseline"][data-series-id="share"]',
            ),
        ).not.toBeNull();
        expect(container.querySelector('[data-kind="frame"]')).not.toBeNull();
        expect(container.textContent).toBe("");
    });
});
