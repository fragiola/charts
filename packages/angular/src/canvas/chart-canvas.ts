import { Directive, input, type Signal } from "@angular/core";
import type { SeriesKind } from "@fragiola/charts";
import {
    type CanvasHost,
    type CanvasPainter,
    createCanvasPainter,
    type PaintFunction,
} from "@fragiola/charts/canvas";
import {
    ɵbindPainterPart as bindPainterPart,
    type ChartGesture,
    injectChartGesture,
} from "@fragiola/charts-angular";

/** The canvas' state: the gesture under way. */
export type ChartCanvasState = ChartGesture;

/**
 * `[chartCanvas]` (`@fragiola/charts-angular/canvas`, the opt-in entry): the app's `canvas` over
 * the whole root the core's painter draws the series on, before `[chartPlot]`. It takes no pointer
 * input: the plot over it takes the gestures, and the hovered, selected and focused points are
 * drawn there, in SVG. The look comes from CSS custom properties on the canvas (token mode: give
 * it a class that sets `--charts-series-<id>-color`, ...) or from `paint`. The painter draws on
 * the engine's changes itself, never through an Angular render; it is the directive's `painter`
 * signal (`#canvas="chartCanvas"`, `canvas.painter()?.get("paint-stats")`).
 */
@Directive({ selector: "[chartCanvas]", exportAs: "chartCanvas" })
export class ChartCanvas {
    /** paint function mode: draws each series; default token mode (`paintMark`) */
    readonly paint = input<PaintFunction | undefined>();
    /** only the series of these kinds (read on mount); default: every series */
    readonly kind = input<SeriesKind | readonly SeriesKind[] | undefined>();
    /** frames, pixel ratio, theme and style; default: the canvas' window (read on mount) */
    readonly host = input<CanvasHost | undefined>();
    /**
     * From how many scatter points the painter paints progressively (exact frames a chunk at a
     * time, gesture steps from a density pyramid); default 2 000 000, `false` never (read on
     * mount)
     */
    readonly progressive = input<number | false | undefined>();
    /** the painter (its `paint-stats`, `run("refresh-tokens")`), and null before and after */
    readonly painter: Signal<CanvasPainter | null>;
    /** the canvas' state */
    readonly state: Signal<ChartCanvasState> = injectChartGesture();

    constructor() {
        this.painter = bindPainterPart({
            part: "canvas",
            create: ({ engine, model, data }, canvas) => {
                const progressive = this.progressive();
                const host = this.host();
                const paint = this.paint();
                const kind = this.kind();
                return createCanvasPainter({
                    engine,
                    model,
                    data,
                    canvas,
                    ...(progressive !== undefined ? { progressive } : {}),
                    ...(host ? { host } : {}),
                    ...(paint ? { paint } : {}),
                    ...(kind !== undefined ? { kind } : {}),
                });
            },
            follow: {
                read: () => this.paint(),
                run: (painter) =>
                    painter.run("set-paint", { paint: this.paint() }),
            },
            data: () => ({ mode: this.paint() ? "paint" : "tokens" }),
        });
    }
}
