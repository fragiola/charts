// Sizing in the adapter (Issue #11): the plot is measured through its own window's
// ResizeObserver, a container with no size draws nothing wrong, a resize redraws, the canvases
// follow the device pixel ratio, and a server-rendered chart hydrates then takes its real size.
import { act, cleanup, render } from "@testing-library/react";
import * as React from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
    type CanvasHost,
    type CanvasPainter,
    ChartCanvas,
    ChartCrosshairCanvas,
    type CrosshairPainter,
} from "../src/canvas.ts";
import { Chart, type ChartContextValue } from "../src/index.ts";
import { Capture, createData, LINES } from "./fixtures/chart.tsx";

/** jsdom has no ResizeObserver: the window's own, driven by the test. */
function stubResizeObserver() {
    const observers = new Set<{
        callback: ResizeObserverCallback;
        targets: Set<Element>;
    }>();
    class Observer {
        readonly entry: {
            callback: ResizeObserverCallback;
            targets: Set<Element>;
        };
        constructor(callback: ResizeObserverCallback) {
            this.entry = { callback, targets: new Set() };
            observers.add(this.entry);
        }
        observe(target: Element) {
            this.entry.targets.add(target);
        }
        unobserve(target: Element) {
            this.entry.targets.delete(target);
        }
        disconnect() {
            this.entry.targets.clear();
        }
    }
    vi.stubGlobal("ResizeObserver", Observer);
    return {
        resize(target: Element, width: number, height: number) {
            for (const observer of observers) {
                if (!observer.targets.has(target)) continue;
                observer.callback(
                    [
                        { target, contentRect: { width, height } },
                    ] as unknown as ResizeObserverEntry[],
                    observer as unknown as ResizeObserver,
                );
            }
        },
        observed: () =>
            [...observers].reduce(
                (count, entry) => count + entry.targets.size,
                0,
            ),
    };
}

/** jsdom has no 2D context: one that takes every call. */
function stubContext() {
    const context = new Proxy({} as Record<string, unknown>, {
        get: (target, key: string) => (key in target ? target[key] : () => {}),
        set(target, key: string, value) {
            target[key] = value;
            return true;
        },
    });
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
        () => context as unknown as CanvasRenderingContext2D,
    );
}

/** A canvas host whose pixel ratio the test changes; its frames run when told. */
function ratioHost() {
    let ratio = 1;
    const listeners = new Set<() => void>();
    const frames: (() => void)[] = [];
    const host: CanvasHost = {
        requestFrame: (callback) => frames.push(() => callback(0)),
        cancelFrame: () => {},
        now: () => 0,
        pixelRatio: () => ratio,
        observePixelRatio: (callback) => {
            listeners.add(callback);
            return () => listeners.delete(callback);
        },
        observeTheme: () => () => {},
        readStyle: () => ({ getPropertyValue: () => "" }),
    };
    return {
        host,
        setRatio(next: number) {
            ratio = next;
            for (const listener of [...listeners]) listener();
            for (const frame of frames.splice(0)) frame();
        },
    };
}

const line = () => <Chart.Line />;
const INSETS = { top: 10, bottom: 30, start: 50, end: 10 };

function Sized(props: {
    into?: { current: ChartContextValue | null };
    initialSize?: { width: number; height: number };
    children?: React.ReactNode;
}) {
    return (
        <Chart.Root
            document={LINES}
            data={createData()}
            insets={INSETS}
            {...(props.initialSize ? { initialSize: props.initialSize } : {})}
        >
            {props.children}
            <Chart.Plot>
                <Chart.Series>{line}</Chart.Series>
                <Chart.Axis axisId="x" />
            </Chart.Plot>
            {props.into ? <Capture into={props.into} /> : null}
        </Chart.Root>
    );
}

const plotOf = (container: Element) =>
    container.querySelector('[data-charts-part="plot"]') as Element;
const clipOf = (container: Element) => {
    const rect = container.querySelector('[data-charts-part="plot-clip-rect"]');
    return ["x", "y", "width", "height"].map((name) =>
        Number(rect?.getAttribute(name)),
    );
};
const pathsOf = (container: Element) =>
    [...container.querySelectorAll('[data-charts-part="line"]')].map(
        (path) => path.getAttribute("d") ?? "",
    );

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe("the chart's size", () => {
    it("is observed on the plot through its window's ResizeObserver, and released on unmount", () => {
        const observer = stubResizeObserver();
        const { container, unmount } = render(<Sized />);
        expect(observer.observed()).toBe(1);
        act(() => observer.resize(plotOf(container), 600, 300));
        expect(clipOf(container)).toEqual([50, 10, 540, 260]);
        expect(pathsOf(container)[0]).toMatch(/^M50,/);
        unmount();
        expect(observer.observed()).toBe(0);
    });

    it("a container with no size, or a hidden one, draws nothing wrong; a resize redraws", () => {
        const observer = stubResizeObserver();
        const { container } = render(<Sized />);
        // not measured yet, then hidden (`display: none` is observed as 0 × 0)
        for (const size of [undefined, [0, 0], [600, 0], [30, 20]] as const) {
            if (size) {
                act(() => observer.resize(plotOf(container), size[0], size[1]));
            }
            const [, , width, height] = clipOf(container);
            expect((width as number) * (height as number)).toBe(0);
            expect(container.innerHTML).not.toContain("NaN");
        }
        act(() => observer.resize(plotOf(container), 600, 300));
        expect(clipOf(container)).toEqual([50, 10, 540, 260]);
        const shown = pathsOf(container);
        expect(shown[0]).toMatch(/^M50,/);
        act(() => observer.resize(plotOf(container), 1200, 300));
        expect(clipOf(container)).toEqual([50, 10, 1140, 260]);
        expect(pathsOf(container)).not.toEqual(shown);
        // hidden and shown again: the same picture
        act(() => observer.resize(plotOf(container), 0, 0));
        act(() => observer.resize(plotOf(container), 600, 300));
        expect(pathsOf(container)).toEqual(shown);
    });

    it("the canvases follow the device pixel ratio and the size", () => {
        stubContext();
        const observer = stubResizeObserver();
        const page = ratioHost();
        const marks = React.createRef<CanvasPainter>();
        const crosshair = React.createRef<CrosshairPainter>();
        const { container } = render(
            <Sized>
                <ChartCanvas host={page.host} painterRef={marks} />
                <ChartCrosshairCanvas host={page.host} painterRef={crosshair} />
            </Sized>,
        );
        act(() => observer.resize(plotOf(container), 600, 300));
        const canvases = [...container.querySelectorAll("canvas")];
        expect(canvases).toHaveLength(2);
        for (const canvas of canvases) {
            expect([canvas.width, canvas.height]).toEqual([600, 300]);
        }
        const paints = marks.current?.get("paint-stats").paints ?? 0;
        act(() => page.setRatio(2));
        for (const canvas of canvases) {
            expect([canvas.width, canvas.height]).toEqual([1200, 600]);
        }
        expect(marks.current?.get("paint-stats").paints).toBe(paints + 1);
        // a fractional ratio: whole device pixels
        act(() => page.setRatio(1.25));
        expect([canvases[0]?.width, canvases[0]?.height]).toEqual([750, 375]);
        // hidden: an empty backing store, and nothing thrown
        act(() => observer.resize(plotOf(container), 0, 0));
        for (const canvas of canvases) {
            expect([canvas.width, canvas.height]).toEqual([0, 0]);
        }
    });
});

describe("where nothing can measure (a test DOM: no ResizeObserver, every box 0 × 0)", () => {
    it("keeps the size it was given: `initialSize`, or a width and a height in pixels", () => {
        const into: { current: ChartContextValue | null } = { current: null };
        const { unmount } = render(
            <Sized into={into} initialSize={{ width: 640, height: 320 }} />,
        );
        expect(into.current?.engine.get("view")).toMatchObject({
            width: 640,
            height: 320,
        });
        unmount();

        render(
            <Chart.Root
                document={LINES}
                data={createData()}
                width={500}
                height={250}
            >
                <Chart.Plot />
                <Capture into={into} />
            </Chart.Root>,
        );
        expect(into.current?.engine.get("view")).toMatchObject({
            width: 500,
            height: 250,
        });
    });
});

describe("a server-rendered chart on the client", () => {
    it("hydrates without a mismatch, then takes its measured size", async () => {
        const observer = stubResizeObserver();
        const error = vi.spyOn(console, "error");
        const size = { width: 600, height: 300 };
        const html = renderToString(<Sized initialSize={size} />);
        expect(html).toMatch(/data-charts-part="line"[^>]* d="M50,/);
        const container = document.createElement("div");
        document.body.append(container);
        container.innerHTML = html;
        const server = pathsOf(container);
        let root: ReturnType<typeof hydrateRoot> | undefined;
        await act(async () => {
            root = hydrateRoot(container, <Sized initialSize={size} />);
        });
        expect(error).not.toHaveBeenCalled();
        // the same picture as the server's until the element is measured
        expect(pathsOf(container)).toEqual(server);
        act(() => observer.resize(plotOf(container), 900, 300));
        expect(clipOf(container)).toEqual([50, 10, 840, 260]);
        expect(pathsOf(container)).not.toEqual(server);
        act(() => root?.unmount());
        container.remove();
    });
});
