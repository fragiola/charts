// The painter parts of the `/canvas`, `/webgl` and `/worker` entries, as packages/react's
// canvas, crosshair-canvas, marks-canvas, worker and painters-follow-engine tests check them: a
// `canvas` over the root that a core painter draws on, by itself (no Vue render per frame or per
// pointer move), made again for another engine and destroyed with the element.
import { mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type Component, h, nextTick, shallowRef } from "vue";
import { createTestLayout } from "../../core/tests/fixtures/test-layout.ts";
import {
    type CanvasHost,
    type CanvasPainter,
    ChartCanvas,
    ChartCrosshairCanvas,
    ChartMarksCanvas,
    type CrosshairPainter,
    type MarksPainter,
    type PaintMark,
} from "../src/canvas.ts";
import {
    Chart,
    type ChartContextValue,
    type ChartDocument,
    createChartData,
} from "../src/index.ts";
import { ChartMarksWebgl, ChartWebgl, type WebglHost } from "../src/webgl.ts";
import {
    ChartWorkerCanvas,
    type WorkerPainter,
    type WorkerPainterHost,
    type WorkerPort,
} from "../src/worker.ts";
import {
    BARS,
    Capture,
    createData,
    fakeHost,
    LINES,
} from "./fixtures/chart.ts";

afterEach(() => {
    Reflect.deleteProperty(
        HTMLCanvasElement.prototype,
        "transferControlToOffscreen",
    );
    vi.restoreAllMocks();
});

/** A canvas host for jsdom: no frames run, the ratio and the tokens given. */
function canvasHost(
    tokens: Record<string, string> = {},
    ratio = 2,
): CanvasHost {
    return {
        requestFrame: () => 1,
        cancelFrame: () => {},
        now: () => 0,
        pixelRatio: () => ratio,
        observePixelRatio: () => () => {},
        observeTheme: () => () => {},
        readStyle: () => ({
            getPropertyValue: (name: string) => tokens[name] ?? "",
        }),
    };
}

/** No WebGL in jsdom: the painters are made, and report that nothing is drawn. */
const webglHost: WebglHost = {
    ...canvasHost({}, 1),
    context: () => null,
    observeContext: () => () => {},
    parseColor: () => [0, 0, 0, 255],
};

/** jsdom has no 2D context: a recording stand-in on every canvas (strokes' and fills' colours). */
function stubContext() {
    const strokes: unknown[] = [];
    const fills: unknown[] = [];
    const context = new Proxy(
        { strokeStyle: "", fillStyle: "" } as Record<string, unknown>,
        {
            get(target, key: string) {
                if (key in target) return target[key];
                if (key === "stroke")
                    return () => strokes.push(target.strokeStyle);
                if (key === "fill") return () => fills.push(target.fillStyle);
                if (key === "measureText") return () => ({ width: 0 });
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
    return { strokes, fills };
}

describe("ChartCanvas (@fragiola/charts-vue/canvas)", () => {
    function canvasChart(options: {
        into?: { current: ChartContextValue | null };
        painterRef?: (painter: CanvasPainter | null) => void;
        paint?: () =>
            | ((context: CanvasRenderingContext2D, mark: PaintMark) => void)
            | undefined;
    }) {
        const data = createData();
        return mount(
            () =>
                h(
                    Chart.Root,
                    { document: LINES, data, host: fakeHost() },
                    () => [
                        h(ChartCanvas, {
                            host: canvasHost({
                                "--charts-series-a-color": "red",
                                "--charts-series-b-color": "blue",
                            }),
                            painterRef: options.painterRef,
                            paint: options.paint?.(),
                        }),
                        h(Chart.Plot),
                        options.into
                            ? h(Capture, { into: options.into })
                            : null,
                    ],
                ),
            { attachTo: document.body },
        );
    }

    it("renders a canvas under the plot that the core's painter draws, in token mode", () => {
        const { strokes } = stubContext();
        let painter: CanvasPainter | null = null;
        const wrapper = canvasChart({ painterRef: (made) => (painter = made) });
        const canvas = wrapper.find("canvas").element as HTMLCanvasElement;
        expect(canvas.getAttribute("data-charts-part")).toBe("canvas");
        expect(canvas.getAttribute("data-mode")).toBe("tokens");
        expect(canvas.getAttribute("aria-hidden")).toBe("true");
        expect(canvas.style.pointerEvents).toBe("none");
        expect(canvas.style.position).toBe("absolute");
        // the root's 1000 × 400 at ratio 2
        expect([canvas.width, canvas.height]).toEqual([2000, 800]);
        expect(strokes).toEqual(["red", "blue"]);
        expect(
            (painter as CanvasPainter | null)?.get("paint-stats").paints,
        ).toBe(1);
        // the plot is after it: stacked over it, taking the gestures
        expect(
            canvas.nextElementSibling?.getAttribute("data-charts-part"),
        ).toBe("plot");
    });

    it("repaints on a zoom, and destroys its painter on unmount", async () => {
        stubContext();
        const into = { current: null as ChartContextValue | null };
        let painter: CanvasPainter | null = null;
        const wrapper = canvasChart({
            into,
            painterRef: (made) => (painter = made),
        });
        into.current?.model.run("viewport.zoom", {
            axisId: "x",
            domain: [10_000, 20_000],
        });
        await nextTick();
        expect(
            (painter as CanvasPainter | null)?.get("paint-stats").paints,
        ).toBe(2);
        wrapper.unmount();
        expect(painter).toBeNull();
    });

    it("paint function mode: the app's function draws each series, and a new one repaints", async () => {
        stubContext();
        const first = vi.fn();
        const paint = shallowRef<typeof first>(first);
        const wrapper = canvasChart({ paint: () => paint.value });
        expect(first.mock.calls.map((call) => call[1].seriesId)).toEqual([
            "a",
            "b",
        ]);
        expect(wrapper.find("canvas").attributes("data-mode")).toBe("paint");
        const second = vi.fn();
        paint.value = second;
        await nextTick();
        expect(second).toHaveBeenCalledTimes(2);
    });

    it("hands its painter to a ref, its `value` set", () => {
        stubContext();
        const painterRef = shallowRef<CanvasPainter | null>(null);
        const data = createData();
        const wrapper = mount(() =>
            h(Chart.Root, { document: LINES, data, host: fakeHost() }, () => [
                h(ChartCanvas, { host: canvasHost(), painterRef }),
            ]),
        );
        expect(painterRef.value?.get("paint-stats")).toBeDefined();
        wrapper.unmount();
        expect(painterRef.value).toBeNull();
    });
});

describe("ChartCrosshairCanvas (@fragiola/charts-vue/canvas)", () => {
    function crosshairChart(options: {
        into: { current: ChartContextValue | null };
        painterRef?: (painter: CrosshairPainter | null) => void;
        paint?: () => ((...args: unknown[]) => void) | undefined;
        renders?: { count: number };
    }) {
        const data = createData();
        return mount(
            () =>
                h(
                    Chart.Root,
                    { document: LINES, data, host: fakeHost() },
                    () => [
                        h(Chart.Plot),
                        h(
                            ChartCrosshairCanvas,
                            {
                                host: canvasHost(
                                    { "--charts-crosshair-color": "red" },
                                    1,
                                ),
                                painterRef: options.painterRef,
                                lines: "both",
                                paint: options.paint?.(),
                            },
                            {
                                // called on each render of the part
                                render: ({
                                    props,
                                }: {
                                    props: Record<string, unknown>;
                                }) => {
                                    if (options.renders)
                                        options.renders.count += 1;
                                    return [h("canvas", props)];
                                },
                            },
                        ),
                        h(Capture, { into: options.into }),
                    ],
                ),
            { attachTo: document.body },
        );
    }

    it("renders a decorative canvas over the plot that takes no pointer", () => {
        stubContext();
        const into = { current: null as ChartContextValue | null };
        const wrapper = crosshairChart({ into });
        const canvas = wrapper.find("canvas").element as HTMLCanvasElement;
        expect(canvas.getAttribute("data-charts-part")).toBe(
            "crosshair-canvas",
        );
        expect(canvas.getAttribute("aria-hidden")).toBe("true");
        expect(canvas.style.pointerEvents).toBe("none");
        expect([canvas.width, canvas.height]).toEqual([1000, 400]);
        expect(
            canvas.previousElementSibling?.getAttribute("data-charts-part"),
        ).toBe("plot");
    });

    it("draws the hover without a Vue render or a DOM change", async () => {
        const { strokes } = stubContext();
        const into = { current: null as ChartContextValue | null };
        let painter: CrosshairPainter | null = null;
        const renders = { count: 0 };
        const wrapper = crosshairChart({
            into,
            renders,
            painterRef: (made) => (painter = made),
        });
        const paints =
            (painter as CrosshairPainter | null)?.get("paint-stats").paints ??
            0;
        into.current?.engine.run("hover-at", { x: 500, y: 200 });
        await nextTick();
        // both lines in one stroke, then the ring
        expect(strokes).toEqual(["red", "red"]);
        // the pointer came in: the plot says so once (`data-hovering`); a move changes nothing
        const before = renders.count;
        const html = wrapper.html();
        for (const x of [600, 700, 800]) {
            into.current?.engine.run("hover-at", { x, y: 200 });
            await nextTick();
        }
        expect(strokes).toHaveLength(8);
        expect(renders.count).toBe(before);
        expect(wrapper.html()).toBe(html);
        // one paint per hover that moved
        expect(
            (painter as CrosshairPainter | null)?.get("paint-stats").paints,
        ).toBe(paints + 4);
        wrapper.unmount();
        expect(painter).toBeNull();
    });

    it("hands the hover to the app's paint function, and a new function repaints", async () => {
        stubContext();
        const into = { current: null as ChartContextValue | null };
        const first = vi.fn();
        const paint = shallowRef<typeof first>(first);
        crosshairChart({ into, paint: () => paint.value });
        into.current?.engine.run("hover-at", { x: 500, y: 200 });
        await nextTick();
        expect(first).toHaveBeenCalledTimes(1);
        expect(first.mock.calls[0]?.[1].hover).toBe(
            into.current?.engine.get("hover"),
        );
        const second = vi.fn();
        paint.value = second;
        await nextTick();
        expect(second).toHaveBeenCalledTimes(1);
    });
});

describe("ChartMarksCanvas and Chart.Marks hovered", () => {
    it("paints the marks with the app's style and keeps the hovered one in SVG", async () => {
        const { fills } = stubContext();
        const data = createChartData();
        data.set("share", {
            x: Float64Array.of(0, 1, 2),
            y: Float64Array.of(1, 1, 2),
        });
        const into = { current: null as ChartContextValue | null };
        let painter: MarksPainter | null = null;
        const look = { fill: "teal" };
        const wrapper = mount(
            () =>
                h(
                    Chart.Root,
                    {
                        document: {
                            version: 1,
                            axes: [],
                            // a kind that names no axes: the layout places the series
                            series: [{ id: "share", kind: "layout" }],
                        } as ChartDocument,
                        data,
                        host: fakeHost(),
                        layout: createTestLayout(),
                    },
                    () => [
                        h(ChartMarksCanvas, {
                            host: canvasHost(),
                            painterRef: (made: MarksPainter | null) =>
                                (painter = made),
                            markStyle: () => look,
                        }),
                        h(Chart.Plot, null, () => [
                            h(Chart.Marks, {
                                hovered: true,
                                "data-testid": "hovered",
                            }),
                        ]),
                        h(Capture, { into }),
                    ],
                ),
            { attachTo: document.body },
        );
        const canvas = wrapper.find("canvas").element as HTMLCanvasElement;
        expect(canvas.getAttribute("data-charts-part")).toBe("marks-canvas");
        expect(canvas.width).toBe(2000);
        expect(new Set(fills)).toEqual(new Set(["teal"]));
        expect(
            (painter as MarksPainter | null)?.get("paint-stats"),
        ).toMatchObject({ marks: 6, batches: 1 });
        const layer = wrapper.find('[data-testid="hovered"]').element;
        expect(layer.children).toHaveLength(0);
        const second = into.current?.engine
            .get("view")
            .layout?.marks.find((mark) => mark.index === 1 && !mark.part);
        into.current?.engine.run("hover-at", {
            x: second?.x ?? Number.NaN,
            y: second?.y ?? Number.NaN,
        });
        await nextTick();
        expect(layer.children).toHaveLength(1);
        expect(layer.firstElementChild?.getAttribute("data-index")).toBe("1");
    });
});

describe("ChartWorkerCanvas (@fragiola/charts-vue/worker)", () => {
    const host: WorkerPainterHost = {
        ...canvasHost({}, 1),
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

    it("follows a new chart: a new canvas goes to a new worker, and an unmount stops it", async () => {
        const { counts, worker } = workers();
        const data = createData();
        const chart = shallowRef<ChartDocument>(LINES);
        let painter: WorkerPainter | null = null;
        const wrapper = mount(() =>
            h(
                Chart.Root,
                { document: chart.value, data, host: fakeHost() },
                () => [
                    h(ChartWorkerCanvas, {
                        worker,
                        host,
                        painterRef: (made: WorkerPainter | null) =>
                            (painter = made),
                    }),
                ],
            ),
        );
        const first = painter as WorkerPainter | null;
        const canvas = wrapper.find("canvas").element;
        expect(first?.get("unsupported")).toEqual([]);
        expect(counts).toEqual({ transfers: 1, started: 1, stopped: 0 });

        // another document: `Chart.Root` makes another model and engine
        chart.value = BARS;
        await nextTick();
        const second = painter as WorkerPainter | null;
        expect(second).not.toBe(first);
        // the painter reads the chart shown now: its bars are another renderer's
        expect(
            second?.get("unsupported").map((entry) => entry.seriesId),
        ).toEqual(["p", "q"]);
        // a canvas is handed over once, so the new painter has a new one
        expect(wrapper.find("canvas").element).not.toBe(canvas);
        expect(counts).toEqual({ transfers: 2, started: 2, stopped: 1 });
        wrapper.unmount();
        expect(counts).toEqual({ transfers: 2, started: 2, stopped: 2 });
        expect(painter).toBeNull();
    });
});

describe("a painter part follows its root's engine", () => {
    interface Painter {
        destroy(): void;
    }
    const PARTS: Record<string, [Component, Record<string, unknown>]> = {
        ChartCanvas: [ChartCanvas, { host: canvasHost({}, 1) }],
        ChartCrosshairCanvas: [ChartCrosshairCanvas, { host: canvasHost() }],
        ChartMarksCanvas: [
            ChartMarksCanvas,
            { host: canvasHost(), markStyle: () => null },
        ],
        ChartWebgl: [ChartWebgl, { host: webglHost }],
        ChartMarksWebgl: [
            ChartMarksWebgl,
            { host: webglHost, markStyle: () => null },
        ],
    };

    for (const [name, [part, props]] of Object.entries(PARTS)) {
        it(`${name}: a new document gives a new painter, and the old one is destroyed`, async () => {
            stubContext();
            const data = createData();
            const painters: Painter[] = [];
            const destroyed: Painter[] = [];
            const painterRef = (painter: Painter | null) => {
                if (!painter || painters.includes(painter)) return;
                painters.push(painter);
                const destroy = painter.destroy;
                painter.destroy = () => {
                    destroyed.push(painter);
                    destroy.call(painter);
                };
            };
            const chart = shallowRef<ChartDocument>(LINES);
            const wrapper = mount(() =>
                h(
                    Chart.Root,
                    { document: chart.value, data, host: fakeHost() },
                    () => [h(part, { ...props, painterRef })],
                ),
            );
            expect(painters.length).toBe(1);
            chart.value = BARS;
            await nextTick();
            expect(painters.length).toBe(2);
            expect(destroyed).toEqual([painters[0]]);
            wrapper.unmount();
            expect(destroyed).toEqual(painters);
        });
    }
});
