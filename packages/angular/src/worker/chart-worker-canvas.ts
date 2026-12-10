import {
    afterEveryRender,
    afterRenderEffect,
    Directive,
    type EmbeddedViewRef,
    effect,
    inject,
    input,
    type Signal,
    signal,
    TemplateRef,
    untracked,
    ViewContainerRef,
} from "@angular/core";
import type { ChartEngine, SeriesKind } from "@fragiola/charts";
import {
    createWorkerPainter,
    type WorkerPainter,
    type WorkerPainterHost,
    type WorkerPort,
} from "@fragiola/charts/worker";
import {
    type ChartGesture,
    injectChart,
    injectChartGesture,
    ɵinjectExportRegistry as injectExportRegistry,
    ɵlistPainter as listPainter,
    ɵPAINTED_LAYER as PAINTED_LAYER,
} from "@fragiola/charts-angular";

/** The worker canvas' state: the gesture under way. */
export type ChartWorkerCanvasState = ChartGesture;

const kebab = (key: string) =>
    key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/** Writes the painted layer's structural style where the app's style replaced a key. */
function layOut(canvas: HTMLCanvasElement): void {
    for (const [key, value] of Object.entries(PAINTED_LAYER)) {
        const name = kebab(key);
        if (canvas.style.getPropertyValue(name) !== value) {
            canvas.style.setProperty(name, value);
        }
    }
}

/**
 * `*chartWorkerCanvas` (`@fragiola/charts-angular/worker`, the opt-in entry): the app's `canvas`
 * over the whole root handed to a worker that paints the scatter, line and area series (the core's
 * worker painter), so the main thread keeps only the engine, the DOM marks and one small message
 * per frame: `<canvas *chartWorkerCanvas="startWorker; kind: 'scatter'" class="layer"></canvas>`.
 * A bar series is not drawn: `painter()?.get("unsupported")` lists it, for another renderer. Like
 * `[chartCanvas]` it takes no input and has no accessible content. Styled by the canvas' token
 * mode. A canvas is handed to a worker once, so the part is structural: when `[chartRoot]` makes
 * another engine (another document, model, data or gesture option), it renders the app's canvas
 * again, for another worker, and the old worker is stopped.
 */
@Directive({ selector: "[chartWorkerCanvas]", exportAs: "chartWorkerCanvas" })
export class ChartWorkerCanvas {
    /**
     * Starts the worker, a script calling `serveWorkerPainter(self)` (read on mount); undefined:
     * the canvas painter paints on the main thread
     */
    readonly worker = input.required<() => WorkerPort | undefined>({
        alias: "chartWorkerCanvas",
    });
    /** only the series of these kinds (read on mount); default every kind (bars are never drawn) */
    readonly kind = input<SeriesKind | readonly SeriesKind[] | undefined>(
        undefined,
        { alias: "chartWorkerCanvasKind" },
    );
    /** frames, pixel ratio, theme, style and colours; default: the canvas' window */
    readonly host = input<WorkerPainterHost | undefined>(undefined, {
        alias: "chartWorkerCanvasHost",
    });
    /** the painter (its `paint-stats`, `run("refresh-tokens")`), and null before and after */
    readonly painter: Signal<WorkerPainter | null>;
    /** the worker canvas' state */
    readonly state: Signal<ChartWorkerCanvasState> = injectChartGesture();

    constructor() {
        const container = inject(ViewContainerRef);
        const template = inject<TemplateRef<unknown>>(TemplateRef);
        const chart = injectChart();
        const registry = injectExportRegistry();
        const painter = signal<WorkerPainter | null>(null);
        this.painter = painter.asReadonly();

        // a view of the app's canvas per engine: the canvas a worker was handed goes with it
        const rendered = signal<{
            engine: ChartEngine;
            canvas: HTMLCanvasElement;
        } | null>(null);
        let view: EmbeddedViewRef<unknown> | null = null;
        effect(() => {
            const engine = chart.engine;
            untracked(() => {
                if (rendered()?.engine === engine) return;
                view?.destroy();
                view = container.createEmbeddedView(template);
                const canvas = view.rootNodes.find(
                    (node): node is HTMLCanvasElement =>
                        (node as Element).localName === "canvas",
                );
                if (!canvas) {
                    throw new Error(
                        "*chartWorkerCanvas must be on a canvas element",
                    );
                }
                canvas.setAttribute("data-charts-part", "worker-canvas");
                canvas.setAttribute("aria-hidden", "true");
                layOut(canvas);
                rendered.set({ engine, canvas });
            });
        });
        // the structural style wins over the app's style bindings, as every part's
        afterEveryRender({
            write: () => {
                const current = rendered();
                if (current) layOut(current.canvas);
            },
        });

        // after a render: the canvas is in the document, with the app's class on it
        afterRenderEffect((onCleanup) => {
            const current = rendered();
            if (!current) return;
            untracked(() => {
                const host = this.host();
                const kind = this.kind();
                const made = createWorkerPainter({
                    engine: chart.engine,
                    model: chart.model,
                    data: chart.data,
                    canvas: current.canvas,
                    worker: this.worker(),
                    ...(host ? { host } : {}),
                    ...(kind !== undefined ? { kind } : {}),
                });
                painter.set(made);
                const unlist = listPainter(registry, current.canvas, made);
                onCleanup(() => {
                    unlist();
                    made.destroy();
                    if (untracked(painter) === made) painter.set(null);
                });
            });
        });
    }
}
