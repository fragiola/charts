// `ChartMarksCanvas` draws a layout's marks on a canvas; `Chart.Marks hovered` keeps the hovered
// one in SVG over it.
import { act, cleanup, render } from "@testing-library/react";
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createTestLayout } from "../../core/tests/fixtures/test-layout.ts";
import {
    type CanvasHost,
    ChartMarksCanvas,
    type MarksPainter,
} from "../src/canvas.ts";
import {
    Chart,
    type ChartContextValue,
    createChartData,
} from "../src/index.ts";
import { Capture, fakeHost } from "./fixtures/chart.tsx";

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

const host: CanvasHost = {
    requestFrame: () => 1,
    cancelFrame: () => {},
    now: () => 0,
    pixelRatio: () => 2,
    observePixelRatio: () => () => {},
    observeTheme: () => () => {},
    readStyle: () => ({ getPropertyValue: () => "" }),
};

function stubContext() {
    const fills: unknown[] = [];
    const context = new Proxy({ fillStyle: "" } as Record<string, unknown>, {
        get(target, key: string) {
            if (key in target) return target[key];
            if (key === "fill") return () => fills.push(target.fillStyle);
            return () => {};
        },
        set(target, key: string, value) {
            target[key] = value;
            return true;
        },
    });
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
        () => context as unknown as CanvasRenderingContext2D,
    );
    return fills;
}

describe("ChartMarksCanvas and Chart.Marks hovered", () => {
    it("paints the marks with the app's style and keeps the hovered one in SVG", () => {
        const fills = stubContext();
        const data = createChartData();
        data.set("share", {
            x: Float64Array.of(0, 1, 2),
            y: Float64Array.of(1, 1, 2),
        });
        const into = { current: null as ChartContextValue | null };
        const painterRef = React.createRef<MarksPainter>();
        const look = { fill: "teal" };
        const { container } = render(
            <Chart.Root
                document={{
                    version: 1,
                    axes: [],
                    // a kind that names no axes: the layout places the series
                    series: [{ id: "share", kind: "layout" }],
                }}
                data={data}
                host={fakeHost()}
                layout={createTestLayout()}
            >
                <ChartMarksCanvas
                    host={host}
                    painterRef={painterRef}
                    markStyle={() => look}
                />
                <Chart.Plot>
                    <Chart.Marks hovered data-testid="hovered" />
                </Chart.Plot>
                <Capture into={into} />
            </Chart.Root>,
        );
        const canvas = container.querySelector("canvas") as HTMLCanvasElement;
        expect(canvas.getAttribute("data-charts-part")).toBe("marks-canvas");
        expect(canvas.width).toBe(2000);
        expect(new Set(fills)).toEqual(new Set(["teal"]));
        expect(painterRef.current?.get("paint-stats")).toMatchObject({
            // a bar and a dot per point
            marks: 6,
            batches: 1,
        });
        const layer = container.querySelector('[data-testid="hovered"]');
        expect(layer?.children).toHaveLength(0);
        const second = into.current?.engine
            .get("view")
            .layout?.marks.find((mark) => mark.index === 1 && !mark.part);
        act(() => {
            into.current?.engine.run("hover-at", {
                x: second?.x ?? Number.NaN,
                y: second?.y ?? Number.NaN,
            });
        });
        expect(layer?.children).toHaveLength(1);
        expect(layer?.firstElementChild?.getAttribute("data-index")).toBe("1");
    });
});
