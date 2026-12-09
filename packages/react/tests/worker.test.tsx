// ChartWorkerCanvas hands its canvas to a worker once: Strict Mode's detach and re-attach of the
// same element keeps the painter (a canvas transfers once), and an unmount stops the worker.
import { act, cleanup, render } from "@testing-library/react";
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Chart } from "../src/index.ts";
import {
    ChartWorkerCanvas,
    type WorkerPainter,
    type WorkerPainterHost,
    type WorkerPort,
} from "../src/worker.ts";
import { BARS, createData, fakeHost, LINES } from "./fixtures/chart.tsx";

afterEach(() => {
    cleanup();
    Reflect.deleteProperty(
        HTMLCanvasElement.prototype,
        "transferControlToOffscreen",
    );
    vi.restoreAllMocks();
    vi.useRealTimers();
});

const host: WorkerPainterHost = {
    requestFrame: () => 1,
    cancelFrame: () => {},
    now: () => 0,
    pixelRatio: () => 1,
    observePixelRatio: () => () => {},
    observeTheme: () => () => {},
    readStyle: () => ({ getPropertyValue: () => "" }),
    parseColor: () => [0, 0, 0, 255],
};

/** Counts transfers, started and stopped workers. */
function workers() {
    const counts = { transfers: 0, started: 0, stopped: 0 };
    // jsdom has no OffscreenCanvas: the transfer is recorded, the worker never paints
    Object.defineProperty(
        HTMLCanvasElement.prototype,
        "transferControlToOffscreen",
        {
            configurable: true,
            value: () => {
                counts.transfers++;
                return {} as OffscreenCanvas;
            },
        },
    );
    const worker = (): WorkerPort => {
        counts.started++;
        return {
            postMessage: () => {},
            addEventListener: () => {},
            removeEventListener: () => {},
            terminate: () => {
                counts.stopped++;
            },
        };
    };
    return { counts, worker };
}

describe("ChartWorkerCanvas (@fragiola/charts-react/worker)", () => {
    it("keeps its painter across Strict Mode's re-attach, and stops the worker on unmount", () => {
        vi.useFakeTimers();
        const { counts, worker } = workers();
        const data = createData();
        const { unmount } = render(
            <React.StrictMode>
                <Chart.Root document={LINES} data={data} host={fakeHost()}>
                    <ChartWorkerCanvas worker={worker} host={host} />
                </Chart.Root>
            </React.StrictMode>,
        );
        act(() => {
            vi.runAllTimers();
        });
        expect(counts).toEqual({ transfers: 1, started: 1, stopped: 0 });
        unmount();
        act(() => {
            vi.runAllTimers();
        });
        expect(counts).toEqual({ transfers: 1, started: 1, stopped: 1 });
    });

    it("follows a new chart under the mounted root: a new canvas goes to a new worker", () => {
        vi.useFakeTimers();
        const { counts, worker } = workers();
        const data = createData();
        const painter: { current: WorkerPainter | null } = { current: null };
        const chart = (document: typeof LINES) => (
            <Chart.Root document={document} data={data} host={fakeHost()}>
                <ChartWorkerCanvas
                    worker={worker}
                    host={host}
                    painterRef={painter}
                />
            </Chart.Root>
        );
        const { rerender, container } = render(chart(LINES));
        act(() => {
            vi.runAllTimers();
        });
        const first = painter.current;
        const canvas = container.querySelector("canvas");
        expect(first?.get("unsupported")).toEqual([]);

        // another document: `Chart.Root` makes another model and engine
        rerender(chart(BARS));
        act(() => {
            vi.runAllTimers();
        });
        expect(painter.current).not.toBe(first);
        // the painter reads the chart shown now: its bars are another renderer's
        expect(
            painter.current?.get("unsupported").map((entry) => entry.seriesId),
        ).toEqual(["p", "q"]);
        // a canvas is handed over once, so the new painter has a new one
        expect(container.querySelector("canvas")).not.toBe(canvas);
        expect(counts).toEqual({ transfers: 2, started: 2, stopped: 1 });
    });
});
