// The painter parts of the `/canvas`, `/webgl` and `/worker` entries, as packages/react's canvas,
// crosshair-canvas, marks-canvas, worker and painters-follow-engine tests and packages/vue's
// painters test check them: the app's `canvas` over the root that a core painter draws on, by
// itself (no Angular render per frame or per pointer move), made again for another engine and
// destroyed with the element.
import { signal, type Type } from "@angular/core";
import { By } from "@angular/platform-browser";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createTestLayout } from "../../core/tests/fixtures/test-layout.ts";
import {
    type CanvasHost,
    ChartCanvas,
    ChartCrosshairCanvas,
    ChartMarksCanvas,
} from "../src/canvas.ts";
import { type ChartDocument, createChartData } from "../src/index.ts";
import { ChartMarksWebgl, ChartWebgl, type WebglHost } from "../src/webgl.ts";
import {
    ChartWorkerCanvas,
    type WorkerPainterHost,
    type WorkerPort,
} from "../src/worker.ts";
import { BARS, createData, fakeHost, LINES } from "./fixtures/chart.ts";
import { hostOf } from "./fixtures/host.ts";
import { type Rendered, render, settle } from "./fixtures/render.ts";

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

/** A chart with the given parts inside its root, before (or after) the plot. */
function chartWith(
    parts: string,
    options: {
        after?: string;
        plot?: string;
        root?: string;
        fields?: Record<string, unknown>;
        imports?: readonly Type<unknown>[];
    } = {},
) {
    return render(
        hostOf(
            `<div chartRoot [document]="doc()" [data]="data" [host]="host" [chartRef]="capture" ${options.root ?? ""}>
                ${parts}<svg chartPlot>${options.plot ?? ""}</svg>${options.after ?? ""}
            </div>`,
            {
                doc: signal(LINES),
                data: createData(),
                host: fakeHost(),
                ...options.fields,
            },
            options.imports,
        ),
    );
}

/** The directive of `type` in a rendered chart. */
function directive<D>(rendered: Rendered<unknown>, type: Type<D>): D {
    const [node] = rendered.fixture.debugElement.queryAllNodes(
        By.directive(type),
    );
    if (!node) throw new Error(`no ${type.name}`);
    return node.injector.get(type);
}

describe("[chartCanvas] (@fragiola/charts-angular/canvas)", () => {
    const tokens = canvasHost({
        "--charts-series-a-color": "red",
        "--charts-series-b-color": "blue",
    });

    it("draws the series on the app's canvas under the plot, in token mode", async () => {
        const { strokes } = stubContext();
        const rendered = await chartWith(
            `<canvas chartCanvas [host]="canvasHost" class="layer"></canvas>`,
            { fields: { canvasHost: tokens }, imports: [ChartCanvas] },
        );
        const canvas = rendered.element.querySelector(
            "canvas",
        ) as HTMLCanvasElement;
        expect(canvas.getAttribute("data-charts-part")).toBe("canvas");
        expect(canvas.getAttribute("data-mode")).toBe("tokens");
        expect(canvas.getAttribute("aria-hidden")).toBe("true");
        expect(canvas.getAttribute("class")).toBe("layer");
        expect(canvas.style.pointerEvents).toBe("none");
        expect(canvas.style.position).toBe("absolute");
        // the root's 1000 × 400 at ratio 2
        expect([canvas.width, canvas.height]).toEqual([2000, 800]);
        expect(strokes).toEqual(["red", "blue"]);
        const part = directive(rendered, ChartCanvas);
        expect(part.painter()?.get("paint-stats").paints).toBe(1);
        expect(part.state()).toMatchObject({ panning: false });
        // the plot is after it: stacked over it, taking the gestures
        expect(
            canvas.nextElementSibling?.getAttribute("data-charts-part"),
        ).toBe("plot");
    });

    it("repaints on a zoom, and destroys its painter with the element", async () => {
        stubContext();
        const rendered = await chartWith(
            `<canvas chartCanvas [host]="canvasHost"></canvas>`,
            { fields: { canvasHost: tokens }, imports: [ChartCanvas] },
        );
        const part = directive(rendered, ChartCanvas);
        const painter = part.painter();
        const destroy = vi.spyOn(painter as { destroy(): void }, "destroy");
        rendered.component.chart?.model.run("viewport.zoom", {
            axisId: "x",
            domain: [10_000, 20_000],
        });
        await settle(rendered.fixture);
        expect(painter?.get("paint-stats").paints).toBe(2);
        rendered.fixture.destroy();
        expect(destroy).toHaveBeenCalledTimes(1);
        expect(part.painter()).toBeNull();
    });

    it("paint function mode: the app's function draws each series, and a new one repaints", async () => {
        stubContext();
        const first = vi.fn();
        const paint = signal<typeof first>(first);
        const rendered = await chartWith(
            `<canvas chartCanvas [host]="canvasHost" [paint]="paint()"></canvas>`,
            { fields: { canvasHost: tokens, paint }, imports: [ChartCanvas] },
        );
        expect(first.mock.calls.map((call) => call[1].seriesId)).toEqual([
            "a",
            "b",
        ]);
        expect(
            rendered.element.querySelector("canvas")?.getAttribute("data-mode"),
        ).toBe("paint");
        const second = vi.fn();
        paint.set(second);
        await settle(rendered.fixture);
        expect(second).toHaveBeenCalledTimes(2);
    });
});

describe("[chartCrosshairCanvas] (@fragiola/charts-angular/canvas)", () => {
    const crosshair = (paint?: ReturnType<typeof signal<unknown>>) =>
        chartWith("", {
            after: `<canvas chartCrosshairCanvas [host]="canvasHost" lines="both" [paint]="paint?.()"></canvas>`,
            fields: {
                canvasHost: canvasHost(
                    { "--charts-crosshair-color": "red" },
                    1,
                ),
                paint,
            },
            imports: [ChartCrosshairCanvas],
        });

    it("renders a decorative canvas over the plot that takes no pointer", async () => {
        stubContext();
        const { element } = await crosshair();
        const canvas = element.querySelector("canvas") as HTMLCanvasElement;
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

    it("draws the hover without an Angular render or a DOM change", async () => {
        const { strokes } = stubContext();
        const rendered = await crosshair();
        const { fixture, component, element } = rendered;
        const part = directive(rendered, ChartCrosshairCanvas);
        const painter = part.painter();
        const paints = painter?.get("paint-stats").paints ?? 0;
        component.chart?.engine.run("hover-at", { x: 500, y: 200 });
        await settle(fixture);
        // both lines in one stroke, then the ring
        expect(strokes).toEqual(["red", "red"]);
        // the pointer came in: the plot says so once (`data-hovering`); a move changes nothing
        const html = element.innerHTML;
        for (const x of [600, 700, 800]) {
            component.chart?.engine.run("hover-at", { x, y: 200 });
            await settle(fixture);
        }
        expect(strokes).toHaveLength(8);
        expect(element.innerHTML).toBe(html);
        // one paint per hover that moved
        expect(painter?.get("paint-stats").paints).toBe(paints + 4);
        fixture.destroy();
        expect(part.painter()).toBeNull();
    });

    it("hands the hover to the app's paint function, and a new function repaints", async () => {
        stubContext();
        const first = vi.fn();
        const paint = signal<unknown>(first);
        const { fixture, component } = await crosshair(paint);
        component.chart?.engine.run("hover-at", { x: 500, y: 200 });
        await settle(fixture);
        expect(first).toHaveBeenCalledTimes(1);
        expect(first.mock.calls[0]?.[1].hover).toBe(
            component.chart?.engine.get("hover"),
        );
        const second = vi.fn();
        paint.set(second);
        await settle(fixture);
        expect(second).toHaveBeenCalledTimes(1);
    });
});

describe("[chartMarksCanvas] and [chartMarks] hovered", () => {
    it("paints the marks with the app's style and keeps the hovered one in SVG", async () => {
        const { fills } = stubContext();
        const data = createChartData();
        data.set("share", {
            x: Float64Array.of(0, 1, 2),
            y: Float64Array.of(1, 1, 2),
        });
        const look = { fill: "teal" };
        const rendered = await chartWith(
            `<canvas chartMarksCanvas [host]="canvasHost" [markStyle]="markStyle"></canvas>`,
            {
                plot: `<svg:g chartMarks hovered data-testid="hovered"></svg:g>`,
                root: `[layout]="layout"`,
                fields: {
                    doc: signal({
                        version: 1,
                        axes: [],
                        // a kind that names no axes: the layout places the series
                        series: [{ id: "share", kind: "layout" }],
                    } as ChartDocument),
                    data,
                    layout: createTestLayout(),
                    canvasHost: canvasHost(),
                    markStyle: () => look,
                },
                imports: [ChartMarksCanvas],
            },
        );
        const { fixture, component, element } = rendered;
        const canvas = element.querySelector("canvas") as HTMLCanvasElement;
        expect(canvas.getAttribute("data-charts-part")).toBe("marks-canvas");
        expect(canvas.width).toBe(2000);
        expect(new Set(fills)).toEqual(new Set(["teal"]));
        expect(
            directive(rendered, ChartMarksCanvas).painter()?.get("paint-stats"),
        ).toMatchObject({ marks: 6, batches: 1 });
        const layer = element.querySelector(
            '[data-testid="hovered"]',
        ) as Element;
        expect(layer.children).toHaveLength(0);
        const second = component.chart?.engine
            .get("view")
            .layout?.marks.find((mark) => mark.index === 1 && !mark.part);
        component.chart?.engine.run("hover-at", {
            x: second?.x ?? Number.NaN,
            y: second?.y ?? Number.NaN,
        });
        await settle(fixture);
        expect(layer.children).toHaveLength(1);
        expect(layer.firstElementChild?.getAttribute("data-index")).toBe("1");
    });
});

describe("*chartWorkerCanvas (@fragiola/charts-angular/worker)", () => {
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

    it("follows a new chart: the app's canvas again, for a new worker, and a destroy stops it", async () => {
        const { counts, worker } = workers();
        const document = signal<ChartDocument>(LINES);
        const rendered = await chartWith(
            `<canvas *chartWorkerCanvas="worker; host: workerHost" class="layer" [style.position]="'static'"></canvas>`,
            {
                fields: { doc: document, worker, workerHost: host },
                imports: [ChartWorkerCanvas],
            },
        );
        const { fixture, element } = rendered;
        const part = directive(rendered, ChartWorkerCanvas);
        const first = part.painter();
        const canvas = element.querySelector("canvas") as HTMLCanvasElement;
        expect(first?.get("unsupported")).toEqual([]);
        expect(counts).toEqual({ transfers: 1, started: 1, stopped: 0 });
        expect(canvas.getAttribute("data-charts-part")).toBe("worker-canvas");
        expect(canvas.getAttribute("aria-hidden")).toBe("true");
        expect(canvas.getAttribute("class")).toBe("layer");
        // the structural style wins over the app's binding
        expect(canvas.style.position).toBe("absolute");
        expect(canvas.style.pointerEvents).toBe("none");
        expect(
            canvas.nextElementSibling?.getAttribute("data-charts-part"),
        ).toBe("plot");

        // another document: `[chartRoot]` makes another model and engine
        document.set(BARS);
        await settle(fixture);
        const second = part.painter();
        expect(second).not.toBe(first);
        // the painter reads the chart shown now: its bars are another renderer's
        expect(
            second?.get("unsupported").map((entry) => entry.seriesId),
        ).toEqual(["p", "q"]);
        // a canvas is handed over once, so the new painter has a new one, in the same place
        const next = element.querySelector("canvas") as HTMLCanvasElement;
        expect(next).not.toBe(canvas);
        expect(element.querySelectorAll("canvas")).toHaveLength(1);
        expect(next.getAttribute("class")).toBe("layer");
        expect(next.style.position).toBe("absolute");
        expect(counts).toEqual({ transfers: 2, started: 2, stopped: 1 });
        fixture.destroy();
        expect(counts).toEqual({ transfers: 2, started: 2, stopped: 2 });
        expect(part.painter()).toBeNull();
    });
});

describe("a painter part follows its root's engine", () => {
    interface Painter {
        destroy(): void;
    }
    const PARTS: Record<string, [Type<unknown>, string, unknown]> = {
        ChartCanvas: [ChartCanvas, "chartCanvas", canvasHost({}, 1)],
        ChartCrosshairCanvas: [
            ChartCrosshairCanvas,
            "chartCrosshairCanvas",
            canvasHost(),
        ],
        ChartMarksCanvas: [
            ChartMarksCanvas,
            'chartMarksCanvas [markStyle]="noStyle"',
            canvasHost(),
        ],
        ChartWebgl: [ChartWebgl, "chartWebgl", webglHost],
        ChartMarksWebgl: [
            ChartMarksWebgl,
            'chartMarksWebgl [markStyle]="noStyle"',
            webglHost,
        ],
    };

    for (const [name, [type, attributes, canvas]] of Object.entries(PARTS)) {
        it(`${name}: a new document gives a new painter, and the old one is destroyed`, async () => {
            stubContext();
            const document = signal<ChartDocument>(LINES);
            const rendered = await chartWith(
                `<canvas ${attributes} [host]="canvasHost"></canvas>`,
                {
                    fields: {
                        doc: document,
                        canvasHost: canvas,
                        noStyle: () => null,
                    },
                    imports: [type],
                },
            );
            const part = directive(rendered, type) as {
                painter: () => Painter | null;
            };
            const painters: Painter[] = [];
            const destroyed: Painter[] = [];
            const track = () => {
                const painter = part.painter();
                if (!painter || painters.includes(painter)) return;
                painters.push(painter);
                const destroy = painter.destroy;
                painter.destroy = () => {
                    destroyed.push(painter);
                    destroy.call(painter);
                };
            };
            track();
            expect(painters.length).toBe(1);
            document.set(BARS);
            await settle(rendered.fixture);
            track();
            expect(painters.length).toBe(2);
            expect(destroyed).toEqual([painters[0]]);
            rendered.fixture.destroy();
            expect(destroyed).toEqual(painters);
        });
    }
});
