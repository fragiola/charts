import { Directive, input, type Signal } from "@angular/core";
import type { Mark, MarkStyle } from "@fragiola/charts";
import {
    createMarksWebglPainter,
    type MarksWebglPainter,
    type WebglHost,
} from "@fragiola/charts/webgl";
import {
    ɵbindPainterPart as bindPainterPart,
    type ChartGesture,
    injectChartGesture,
} from "@fragiola/charts-angular";

/** The WebGL marks canvas' state: the gesture under way. */
export type ChartMarksWebglState = ChartGesture;

/**
 * `[chartMarksWebgl]` (`@fragiola/charts-angular/webgl`): the app's `canvas` over the whole root
 * the core's WebGL marks painter draws a layout's marks on (any family, from its mark buffers; a
 * viewport step sets uniforms only), before `[chartPlot]`. The hovered, selected and focused marks
 * stay in SVG over it (`[chartMarks] hovered`, `[chartMarks] selected`, `[chartFocusIndicator]`).
 * The look is the app's `markStyle`, as `[chartMarksCanvas]`'.
 */
@Directive({ selector: "[chartMarksWebgl]", exportAs: "chartMarksWebgl" })
export class ChartMarksWebgl {
    /** a mark's look, or null to skip it; a new function repaints, a stable one never does */
    readonly markStyle = input.required<(mark: Mark) => MarkStyle | null>();
    /** frames, pixel ratio and the WebGL context; default: the canvas' window (read on mount) */
    readonly host = input<WebglHost | undefined>();
    /** the painter (its `stats()`), and null before and after */
    readonly painter: Signal<MarksWebglPainter | null>;
    /** the WebGL marks canvas' state */
    readonly state: Signal<ChartMarksWebglState> = injectChartGesture();

    constructor() {
        this.painter = bindPainterPart({
            part: "marks-webgl",
            create: ({ engine }, canvas) => {
                const host = this.host();
                return createMarksWebglPainter({
                    engine,
                    canvas,
                    // the function given now, whichever it is
                    style: (mark) => this.markStyle()(mark),
                    ...(host ? { host } : {}),
                });
            },
            follow: {
                read: () => this.markStyle(),
                run: (painter) => painter.run("repaint"),
            },
        });
    }
}
