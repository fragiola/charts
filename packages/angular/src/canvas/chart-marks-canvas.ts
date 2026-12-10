import { Directive, input, type Signal } from "@angular/core";
import type { Mark, MarkStyle } from "@fragiola/charts";
import {
    type CanvasHost,
    createMarksPainter,
    type MarksPainter,
} from "@fragiola/charts/canvas";
import {
    ɵbindPainterPart as bindPainterPart,
    type ChartGesture,
    injectChartGesture,
} from "@fragiola/charts-angular";

/** The marks canvas' state: the gesture under way. */
export type ChartMarksCanvasState = ChartGesture;

/**
 * `[chartMarksCanvas]` (`@fragiola/charts-angular/canvas`): the app's `canvas` over the whole root
 * the core's marks painter draws a layout's marks on (a large network, a dense heatmap), before
 * `[chartPlot]`. The hovered, selected and focused marks stay in SVG over it (`[chartMarks]
 * hovered`, `[chartMarks] selected`, `[chartFocusIndicator]`). The look is the app's `markStyle`.
 */
@Directive({ selector: "[chartMarksCanvas]", exportAs: "chartMarksCanvas" })
export class ChartMarksCanvas {
    /** a mark's look, or null to skip it; a new function repaints, a stable one never does */
    readonly markStyle = input.required<(mark: Mark) => MarkStyle | null>();
    /** frames and pixel ratio; default: the canvas' window (read on mount) */
    readonly host = input<CanvasHost | undefined>();
    /** the painter (its `stats()`), and null before and after */
    readonly painter: Signal<MarksPainter | null>;
    /** the marks canvas' state */
    readonly state: Signal<ChartMarksCanvasState> = injectChartGesture();

    constructor() {
        this.painter = bindPainterPart({
            part: "marks-canvas",
            create: ({ engine }, canvas) => {
                const host = this.host();
                return createMarksPainter({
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
