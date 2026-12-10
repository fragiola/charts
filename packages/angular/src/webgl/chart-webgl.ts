import { Directive, input, type Signal } from "@angular/core";
import type { SeriesKind } from "@fragiola/charts";
import {
    createWebglPainter,
    type WebglHost,
    type WebglPainter,
} from "@fragiola/charts/webgl";
import {
    ɵbindPainterPart as bindPainterPart,
    type ChartGesture,
    injectChartGesture,
} from "@fragiola/charts-angular";

/** The WebGL canvas' state: the gesture under way. */
export type ChartWebglState = ChartGesture;

/**
 * `[chartWebgl]` (`@fragiola/charts-angular/webgl`, the opt-in entry): the app's `canvas` over
 * the whole root that the core's WebGL painter draws the series on (scatter, line, area and bar),
 * from the chart's data uploaded once and zoomed by uniforms. Like `[chartCanvas]` it takes no
 * input and has no accessible content: `[chartPlot]` over it takes the gestures and draws the
 * hovered, selected and focused points. Styled by the same CSS custom properties as the canvas'
 * token mode.
 */
@Directive({ selector: "[chartWebgl]", exportAs: "chartWebgl" })
export class ChartWebgl {
    /** only the series of these kinds (read on mount); default every kind */
    readonly kind = input<SeriesKind | readonly SeriesKind[] | undefined>();
    /** frames, pixel ratio, theme, style and the WebGL context; default: the canvas' window */
    readonly host = input<WebglHost | undefined>();
    /** the painter (its `paint-stats`, `run("refresh-tokens")`), and null before and after */
    readonly painter: Signal<WebglPainter | null>;
    /** the WebGL canvas' state */
    readonly state: Signal<ChartWebglState> = injectChartGesture();

    constructor() {
        this.painter = bindPainterPart({
            part: "webgl",
            create: ({ engine, model, data }, canvas) => {
                const host = this.host();
                const kind = this.kind();
                return createWebglPainter({
                    engine,
                    model,
                    data,
                    canvas,
                    ...(host ? { host } : {}),
                    ...(kind !== undefined ? { kind } : {}),
                });
            },
        });
    }
}
