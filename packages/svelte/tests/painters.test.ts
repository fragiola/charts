// The painter parts of the `/canvas`, `/webgl` and `/worker` entries, as packages/react's canvas,
// crosshair-canvas, marks-canvas, worker and painters-follow-engine tests and packages/vue's
// tests/painters.test.ts check them: a `canvas` over the root that a core painter draws on, by
// itself (no Svelte render per frame or per pointer move), made again for another engine and
// destroyed with the element; the painter is `bind:painter`.
import { render } from "@testing-library/svelte";
import { tick } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createTestLayout } from "../../core/tests/fixtures/test-layout.ts";
import type {
    CanvasHost,
    CanvasPainter,
    CrosshairPainter,
    MarksPainter,
} from "../src/canvas.js";
import {
    type ChartContextValue,
    type ChartDocument,
    createChartData,
} from "../src/index.js";
import type { WebglHost } from "../src/webgl.js";
import type {
    WorkerPainter,
    WorkerPainterHost,
    WorkerPort,
} from "../src/worker.js";
import { BARS, createData, LINES } from "./fixtures/chart.js";
import PainterChart from "./fixtures/painter-chart.svelte";

afterEach(() => {
    Reflect.deleteProperty(
        HTMLCanvasElement.prototype,
        "transferControlToOffscreen",
    );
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

/** Draws a painter part; the painters it bound (each once, in order) and the chart. */
function draw(props: Record<string, unknown>) {
    const painters: { destroy(): void }[] = [];
    const destroyed: unknown[] = [];
    let chart: ChartContextValue | undefined;
    const result = render(PainterChart, {
        document: LINES,
        data: createData(),
        onpainter: (painter: unknown) => {
            const made = painter as { destroy(): void } | null;
            if (!made || painters.includes(made)) return;
            painters.push(made);
            const destroy = made.destroy;
            made.destroy = () => {
                destroyed.push(made);
                destroy.call(made);
            };
        },
        capture: (value: ChartContextValue) => {
            chart = value;
        },
        ...props,
    } as never);
    return {
        ...result,
        painters,
        destroyed,
        chart: () => chart as ChartContextValue,
    };
}

describe("ChartCanvas (@fragiola/charts-svelte/canvas)", () => {
    const tokens = {
        "--charts-series-a-color": "red",
        "--charts-series-b-color": "blue",
    };

    it("renders a canvas under the plot that the core's painter draws, in token mode", async () => {
        const { strokes } = stubContext();
        const { container, painters } = draw({
            part: "canvas",
            partProps: { host: canvasHost(tokens) },
        });
        await tick();
        const canvas = container.querySelector("canvas") as HTMLCanvasElement;
        expect(canvas.getAttribute("data-charts-part")).toBe("canvas");
        expect(canvas.getAttribute("data-mode")).toBe("tokens");
        expect(canvas.getAttribute("aria-hidden")).toBe("true");
        expect(canvas.style.pointerEvents).toBe("none");
        expect(canvas.style.position).toBe("absolute");
        // the root's 1000 × 400 at ratio 2
        expect([canvas.width, canvas.height]).toEqual([2000, 800]);
        expect(strokes).toEqual(["red", "blue"]);
        expect(
            (painters[0] as CanvasPainter | undefined)?.get("paint-stats")
                .paints,
        ).toBe(1);
        // the plot is after it: stacked over it, taking the gestures
        expect(
            canvas.nextElementSibling?.getAttribute("data-charts-part"),
        ).toBe("plot");
    });

    it("repaints on a zoom, and destroys its painter on unmount", async () => {
        stubContext();
        const { chart, painters, destroyed, unmount } = draw({
            part: "canvas",
            partProps: { host: canvasHost(tokens) },
        });
        await tick();
        chart().model.run("viewport.zoom", {
            axisId: "x",
            domain: [10_000, 20_000],
        });
        await tick();
        const painter = painters[0] as CanvasPainter | undefined;
        expect(painter?.get("paint-stats").paints).toBe(2);
        unmount();
        expect(destroyed).toEqual([painter]);
    });

    it("paint function mode: the app's function draws each series, and a new one repaints", async () => {
        stubContext();
        const first = vi.fn();
        const { container, rerender, painters } = draw({
            part: "canvas",
            partProps: { host: canvasHost(), paint: first },
        });
        await tick();
        expect(first.mock.calls.map((call) => call[1].seriesId)).toEqual([
            "a",
            "b",
        ]);
        expect(
            container.querySelector("canvas")?.getAttribute("data-mode"),
        ).toBe("paint");
        const second = vi.fn();
        await rerender({ partProps: { host: canvasHost(), paint: second } });
        expect(second).toHaveBeenCalledTimes(2);
        // the same painter, told to paint with the new function
        expect(painters).toHaveLength(1);
    });

    it("its `render` snippet renders the app's canvas, which the painter draws on", async () => {
        stubContext();
        const { container, painters } = draw({
            part: "canvas",
            ownCanvas: true,
            partProps: { host: canvasHost(), class: "series-colours" },
        });
        await tick();
        const canvas = container.querySelector("canvas") as HTMLCanvasElement;
        expect(canvas.getAttribute("data-own")).toBe("idle");
        expect(canvas.getAttribute("data-charts-part")).toBe("canvas");
        expect(canvas.getAttribute("class")).toBe("series-colours");
        expect(canvas.style.pointerEvents).toBe("none");
        expect(canvas.width).toBe(2000);
        expect(painters).toHaveLength(1);
    });
});

describe("ChartCrosshairCanvas (@fragiola/charts-svelte/canvas)", () => {
    const crosshair = (paint?: unknown) =>
        draw({
            part: "crosshair",
            partProps: {
                host: canvasHost({ "--charts-crosshair-color": "red" }, 1),
                lines: "both",
                ...(paint ? { paint } : {}),
            },
        });

    it("renders a decorative canvas over the plot that takes no pointer", async () => {
        stubContext();
        const { container } = crosshair();
        await tick();
        const canvas = container.querySelector("canvas") as HTMLCanvasElement;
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

    it("draws the hover without a Svelte render or a DOM change", async () => {
        const { strokes } = stubContext();
        const { container, chart, painters, destroyed, unmount } = crosshair();
        await tick();
        const painter = painters[0] as CrosshairPainter | undefined;
        const paints = painter?.get("paint-stats").paints ?? 0;
        chart().engine.run("hover-at", { x: 500, y: 200 });
        await tick();
        // both lines in one stroke, then the ring
        expect(strokes).toEqual(["red", "red"]);
        // the pointer came in: the plot says so once (`data-hovering`); a move changes nothing
        const html = container.innerHTML;
        for (const x of [600, 700, 800]) {
            chart().engine.run("hover-at", { x, y: 200 });
            await tick();
        }
        expect(strokes).toHaveLength(8);
        expect(container.innerHTML).toBe(html);
        // one paint per hover that moved
        expect(painter?.get("paint-stats").paints).toBe(paints + 4);
        unmount();
        expect(destroyed).toEqual([painter]);
    });

    it("hands the hover to the app's paint function, and a new function repaints", async () => {
        stubContext();
        const first = vi.fn();
        const { chart, rerender, painters } = crosshair(first);
        await tick();
        chart().engine.run("hover-at", { x: 500, y: 200 });
        await tick();
        expect(first).toHaveBeenCalledTimes(1);
        expect(first.mock.calls[0]?.[1].hover).toBe(
            chart().engine.get("hover"),
        );
        const second = vi.fn();
        await rerender({
            partProps: {
                host: canvasHost({}, 1),
                lines: "both",
                paint: second,
            },
        });
        expect(second).toHaveBeenCalledTimes(1);
        expect(painters).toHaveLength(1);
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
        const look = { fill: "teal" };
        const { container, chart, painters } = draw({
            part: "marks",
            document: {
                version: 1,
                axes: [],
                // a kind that names no axes: the layout places the series
                series: [{ id: "share", kind: "layout" }],
            } as ChartDocument,
            data,
            layout: createTestLayout(),
            partProps: { host: canvasHost(), markStyle: () => look },
        });
        await tick();
        const canvas = container.querySelector("canvas") as HTMLCanvasElement;
        expect(canvas.getAttribute("data-charts-part")).toBe("marks-canvas");
        expect(canvas.width).toBe(2000);
        expect(new Set(fills)).toEqual(new Set(["teal"]));
        expect(
            (painters[0] as MarksPainter | undefined)?.get("paint-stats"),
        ).toMatchObject({ marks: 6, batches: 1 });
        const layer = container.querySelector(
            '[data-testid="hovered"]',
        ) as Element;
        expect(layer.children).toHaveLength(0);
        const second = chart()
            .engine.get("view")
            .layout?.marks.find((mark) => mark.index === 1 && !mark.part);
        chart().engine.run("hover-at", {
            x: second?.x ?? Number.NaN,
            y: second?.y ?? Number.NaN,
        });
        await tick();
        expect(layer.children).toHaveLength(1);
        expect(layer.firstElementChild?.getAttribute("data-index")).toBe("1");
    });
});

describe("ChartWorkerCanvas (@fragiola/charts-svelte/worker)", () => {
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
        const { container, rerender, painters, unmount } = draw({
            part: "worker",
            data,
            partProps: { worker, host },
        });
        await tick();
        const first = painters[0] as WorkerPainter | undefined;
        const canvas = container.querySelector("canvas");
        expect(first?.get("unsupported")).toEqual([]);
        expect(counts).toEqual({ transfers: 1, started: 1, stopped: 0 });

        // another document: `Chart.Root` makes another model and engine
        await rerender({ document: BARS });
        const second = painters[1] as WorkerPainter | undefined;
        expect(second).toBeDefined();
        expect(second).not.toBe(first);
        // the painter reads the chart shown now: its bars are another renderer's
        expect(
            second?.get("unsupported").map((entry) => entry.seriesId),
        ).toEqual(["p", "q"]);
        // a canvas is handed over once, so the new painter has a new one
        expect(container.querySelector("canvas")).not.toBe(canvas);
        expect(counts).toEqual({ transfers: 2, started: 2, stopped: 1 });
        unmount();
        expect(counts).toEqual({ transfers: 2, started: 2, stopped: 2 });
    });
});

describe("a painter part follows its root's engine", () => {
    const PARTS: Record<string, [string, Record<string, unknown>]> = {
        ChartCanvas: ["canvas", { host: canvasHost({}, 1) }],
        ChartCrosshairCanvas: ["crosshair", { host: canvasHost() }],
        ChartMarksCanvas: ["marks", { host: canvasHost() }],
        ChartWebgl: ["webgl", { host: webglHost }],
        ChartMarksWebgl: ["marks-webgl", { host: webglHost }],
    };

    for (const [name, [part, partProps]] of Object.entries(PARTS)) {
        it(`${name}: a new document gives a new painter, and the old one is destroyed`, async () => {
            stubContext();
            const { rerender, painters, destroyed, unmount } = draw({
                part,
                partProps,
            });
            await tick();
            expect(painters.length).toBe(1);
            await rerender({ document: BARS });
            expect(painters.length).toBe(2);
            expect(destroyed).toEqual([painters[0]]);
            unmount();
            expect(destroyed).toEqual(painters);
        });
    }
});
