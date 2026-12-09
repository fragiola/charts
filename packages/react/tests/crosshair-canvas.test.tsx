// `ChartCrosshairCanvas`: the crosshair painted by the core straight from the engine's hover, so
// a pointer move re-renders no React component and changes no DOM node (Issue #11, cause A).
import { act, cleanup, render } from "@testing-library/react";
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
    type CanvasHost,
    ChartCrosshairCanvas,
    type CrosshairPainter,
} from "../src/canvas.ts";
import { Chart, type ChartContextValue } from "../src/index.ts";
import { Capture, createData, fakeHost, LINES } from "./fixtures/chart.tsx";

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

function canvasHost(tokens: Record<string, string> = {}): CanvasHost {
    return {
        requestFrame: () => 1,
        cancelFrame: () => {},
        now: () => 0,
        pixelRatio: () => 1,
        observePixelRatio: () => () => {},
        observeTheme: () => () => {},
        readStyle: () => ({
            getPropertyValue: (name: string) => tokens[name] ?? "",
        }),
    };
}

/** jsdom has no 2D context: one that records the strokes' colours. */
function stubContext() {
    const strokes: unknown[] = [];
    const context = new Proxy(
        { strokeStyle: "", fillStyle: "" } as Record<string, unknown>,
        {
            get(target, key: string) {
                if (key in target) return target[key];
                if (key === "stroke")
                    return () => strokes.push(target.strokeStyle);
                return () => {};
            },
            set(target, key: string, value) {
                target[key] = value;
                return true;
            },
        },
    );
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
        () => context as unknown as CanvasRenderingContext2D,
    );
    return strokes;
}

let renders = 0;
function Counted(props: React.ComponentProps<typeof ChartCrosshairCanvas>) {
    renders += 1;
    return <ChartCrosshairCanvas {...props} />;
}

function CrosshairChart(props: {
    into?: { current: ChartContextValue | null };
    painterRef?: React.Ref<CrosshairPainter | null>;
    paint?: React.ComponentProps<typeof ChartCrosshairCanvas>["paint"];
}) {
    // one data store for the chart's life: another one would be another chart
    const [data] = React.useState(createData);
    return (
        <Chart.Root document={LINES} data={data} host={fakeHost()}>
            <Chart.Plot />
            <Counted
                host={canvasHost({ "--charts-crosshair-color": "red" })}
                painterRef={props.painterRef}
                lines="both"
                {...(props.paint ? { paint: props.paint } : {})}
            />
            {props.into ? <Capture into={props.into} /> : null}
        </Chart.Root>
    );
}

describe("ChartCrosshairCanvas (@fragiola/charts-react/canvas)", () => {
    it("renders a decorative canvas over the plot that takes no pointer", () => {
        stubContext();
        const { container } = render(<CrosshairChart />);
        const canvas = container.querySelector("canvas") as HTMLCanvasElement;
        expect(canvas.getAttribute("data-charts-part")).toBe(
            "crosshair-canvas",
        );
        expect(canvas.getAttribute("aria-hidden")).toBe("true");
        expect(canvas.style.pointerEvents).toBe("none");
        expect(canvas.style.position).toBe("absolute");
        expect([canvas.width, canvas.height]).toEqual([1000, 400]);
        // after the plot: stacked over it
        expect(
            canvas.previousElementSibling?.getAttribute("data-charts-part"),
        ).toBe("plot");
    });

    it("draws the hover without a React render or a DOM change", () => {
        const strokes = stubContext();
        const into = { current: null as ChartContextValue | null };
        const painterRef = React.createRef<CrosshairPainter>();
        const { container } = render(
            <CrosshairChart into={into} painterRef={painterRef} />,
        );
        const before = renders;
        const paints = painterRef.current?.get("paint-stats").paints ?? 0;
        act(() => {
            into.current?.engine.run("hover-at", { x: 500, y: 200 });
        });
        // both lines in one stroke, then the ring
        expect(strokes).toEqual(["red", "red"]);
        // the pointer came in: the plot says so once (`data-hovering`); a move changes nothing
        const html = container.innerHTML;
        for (const x of [600, 700, 800]) {
            act(() => {
                into.current?.engine.run("hover-at", { x, y: 200 });
            });
        }
        expect(strokes).toHaveLength(8);
        expect(renders).toBe(before);
        expect(container.innerHTML).toBe(html);
        // one paint per hover that moved
        expect(painterRef.current?.get("paint-stats").paints).toBe(paints + 4);
    });

    it("hands the hover to the app's paint function, and a new function repaints", () => {
        stubContext();
        const into = { current: null as ChartContextValue | null };
        const first = vi.fn();
        const { rerender } = render(
            <CrosshairChart into={into} paint={first} />,
        );
        act(() => {
            into.current?.engine.run("hover-at", { x: 500, y: 200 });
        });
        expect(first).toHaveBeenCalledTimes(1);
        expect(first.mock.calls[0]?.[1].hover).toBe(
            into.current?.engine.get("hover"),
        );
        const second = vi.fn();
        rerender(<CrosshairChart into={into} paint={second} />);
        expect(second).toHaveBeenCalledTimes(1);
    });

    it("destroys its painter on unmount", () => {
        stubContext();
        const painterRef = React.createRef<CrosshairPainter>();
        const { unmount } = render(<CrosshairChart painterRef={painterRef} />);
        expect(painterRef.current).not.toBeNull();
        unmount();
        expect(painterRef.current).toBeNull();
    });
});
