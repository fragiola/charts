// Mount and unmount, over and over, in Strict Mode (Epic #16, Issue #15): a chart with its DOM
// parts and each painter component is rendered and removed many times over one model and one
// data store. Strict Mode mounts everything twice the first time, so every count below also
// holds for a double mount. Nothing is left: no subscription to the model or the data, no size
// observer, no frame or timer asked of the host, no painter observer, no WebGL object, no
// worker. Counted, never timed.
import { act, cleanup, render } from "@testing-library/react";
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type CanvasHost, ChartCanvas } from "../src/canvas.ts";
import {
    Chart,
    type ChartData,
    type ChartHost,
    type ChartModel,
    createChartModel,
    dataExtentOf,
} from "../src/index.ts";
import { ChartWebgl, type WebglHost } from "../src/webgl.ts";
import {
    ChartWorkerCanvas,
    type WorkerPainterHost,
    type WorkerPort,
} from "../src/worker.ts";
import { createData, LINES } from "./fixtures/chart.tsx";

const ROUNDS = 20;

afterEach(() => {
    cleanup();
    Reflect.deleteProperty(
        HTMLCanvasElement.prototype,
        "transferControlToOffscreen",
    );
    vi.restoreAllMocks();
    vi.useRealTimers();
});

/** A model and a data store that count who listens to them. */
function sources() {
    const live = { model: 0, data: 0 };
    const counted = <T extends (listener: never) => () => void>(
        subscribe: T,
        key: "model" | "data",
    ) =>
        ((listener: never) => {
            live[key]++;
            const stop = subscribe(listener);
            let stopped = false;
            return () => {
                if (!stopped) live[key]--;
                stopped = true;
                stop();
            };
        }) as T;
    const store = createData();
    const base = createChartModel(LINES, { extentOf: dataExtentOf(store) });
    const model = {
        ...base,
        subscribe: counted(base.subscribe, "model"),
    } as ChartModel;
    const data = {
        ...store,
        subscribe: counted(store.subscribe, "data"),
    } as ChartData;
    return { model, data, live };
}

/** What a host still holds for the chart: frames and timers to come, observers. */
function hosts() {
    const held = { frames: 0, timers: 0, sizes: 0, observers: 0 };
    let id = 0;
    const ids = { frames: new Set<number>(), timers: new Set<number>() };
    const ask = (kind: "frames" | "timers") => () => {
        ids[kind].add(++id);
        held[kind] = ids[kind].size;
        return id;
    };
    const drop = (kind: "frames" | "timers") => (given: number) => {
        ids[kind].delete(given);
        held[kind] = ids[kind].size;
    };
    const observe = () => {
        held.observers++;
        let stopped = false;
        return () => {
            if (!stopped) held.observers--;
            stopped = true;
        };
    };
    const chart: ChartHost = {
        requestFrame: ask("frames"),
        cancelFrame: drop("frames"),
        setTimer: ask("timers"),
        clearTimer: drop("timers"),
        now: () => 0,
        observeSize: (_element, callback) => {
            held.sizes++;
            callback({ width: 1000, height: 400 });
            return () => {
                held.sizes--;
            };
        },
    };
    const canvas: CanvasHost = {
        requestFrame: ask("frames"),
        cancelFrame: drop("frames"),
        now: () => 0,
        pixelRatio: () => 1,
        observePixelRatio: observe,
        observeTheme: observe,
        observeDeviceSize: observe,
        readStyle: () => ({
            getPropertyValue: (name: string) =>
                name === "--charts-color" ? "#ff0000" : "",
        }),
    };
    return { held, chart, canvas };
}

/** A WebGL2 context stand-in that counts the objects created and not deleted. */
function countingGl() {
    const live = new Set<object>();
    const gl = new Proxy(
        {},
        {
            get(_target, key: string) {
                if (/^[A-Z_0-9]+$/.test(key)) return key.length;
                if (/^create(Buffer|VertexArray|Program|Shader)$/.test(key)) {
                    return () => {
                        const made = { kind: key };
                        live.add(made);
                        return made;
                    };
                }
                if (/^delete(Buffer|VertexArray|Program|Shader)$/.test(key)) {
                    return (given: object) => live.delete(given);
                }
                if (
                    key === "getShaderParameter" ||
                    key === "getProgramParameter"
                )
                    return () => true;
                if (key === "getUniformLocation") return () => ({});
                if (key === "getAttribLocation") return () => 0;
                return () => undefined;
            },
        },
    ) as unknown as WebGL2RenderingContext;
    return { gl, live };
}

/** jsdom has no 2D context: one that takes every call. */
function stubContext() {
    const context = new Proxy({} as Record<string, unknown>, {
        get(target, key: string) {
            if (key in target) return target[key];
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
}

const line = () => <Chart.Line />;

describe("a chart mounted and unmounted over and over, in Strict Mode", () => {
    it("holds nothing after each unmount: its DOM parts, the canvas, WebGL and worker painters", () => {
        vi.useFakeTimers();
        stubContext();
        const from = sources();
        const workers = { started: 0, stopped: 0, listeners: 0 };
        Object.defineProperty(
            HTMLCanvasElement.prototype,
            "transferControlToOffscreen",
            { configurable: true, value: () => ({}) as OffscreenCanvas },
        );
        const worker = (): WorkerPort => {
            workers.started++;
            return {
                postMessage: () => {},
                addEventListener: () => {
                    workers.listeners++;
                },
                removeEventListener: () => {
                    workers.listeners--;
                },
                terminate: () => {
                    workers.stopped++;
                },
            };
        };
        for (let round = 0; round < ROUNDS; round++) {
            const page = hosts();
            const context = countingGl();
            const webgl: WebglHost = {
                ...page.canvas,
                context: () => context.gl,
                observeContext: () => {
                    page.held.observers++;
                    return () => {
                        page.held.observers--;
                    };
                },
                parseColor: () => [255, 0, 0, 255],
            };
            const workerHost: WorkerPainterHost = {
                ...page.canvas,
                parseColor: () => [255, 0, 0, 255],
            };
            const { unmount, container } = render(
                <React.StrictMode>
                    <Chart.Root
                        model={from.model}
                        data={from.data}
                        host={page.chart}
                    >
                        <ChartCanvas host={page.canvas} />
                        <ChartWebgl host={webgl} />
                        <ChartWorkerCanvas worker={worker} host={workerHost} />
                        <Chart.Plot>
                            <Chart.Series>{line}</Chart.Series>
                            <Chart.Crosshair />
                            <Chart.FocusIndicator />
                        </Chart.Plot>
                        <Chart.Legend>
                            {(series) => (
                                <Chart.LegendItem seriesId={series.id} />
                            )}
                        </Chart.Legend>
                        <Chart.LiveRegion format={() => "changed"} />
                    </Chart.Root>
                </React.StrictMode>,
            );
            act(() => {
                vi.runAllTimers();
            });
            // mounted (twice, the first time): one of each, not two
            expect(from.live.model).toBeGreaterThan(0);
            expect(page.held.sizes).toBe(1);
            expect(context.live.size).toBeGreaterThan(0);
            expect(workers.started - workers.stopped).toBe(1);
            // the chart is used: a hover asks for a frame, the app appends and edits
            const plot = container.querySelector('[data-charts-part="plot"]');
            act(() => {
                plot?.dispatchEvent(
                    new MouseEvent("pointermove", {
                        clientX: 300,
                        clientY: 200,
                        bubbles: true,
                    }),
                );
                from.data.append("a", {
                    x: Float64Array.of(1_000_000 + round * 1000),
                    y: Float64Array.of(round),
                });
                from.model.run("series.hide", { seriesId: "b" });
                from.model.run("series.show", { seriesId: "b" });
            });
            unmount();
            act(() => {
                vi.runAllTimers();
            });
            expect(from.live).toEqual({ model: 0, data: 0 });
            expect(page.held).toEqual({
                frames: 0,
                timers: 0,
                sizes: 0,
                observers: 0,
            });
            expect(context.live.size).toBe(0);
            expect(workers.started - workers.stopped).toBe(0);
            expect(workers.listeners).toBe(0);
        }
        expect(workers.started).toBe(ROUNDS);
        // the commits of every round went through the one model
        expect(from.data.get("a")?.length).toBe(1000 + ROUNDS);
    });
});
