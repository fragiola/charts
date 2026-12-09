// @fragiola/charts/canvas: the canvas renderer, an opt-in entry (Fragiola core-and-adapters.md,
// "Optional features ship as opt-in subpath entries"). The main entry never imports it
// (tests/canvas/entry.test.ts), so an app that draws only SVG never ships it.

export {
    type CanvasDrawingContext,
    type CanvasHost,
    canvasHostOf,
    type OffPageCanvas,
    type TokenSource,
} from "./canvas/canvas-host.ts";
export {
    type CanvasPainter,
    type CanvasPainterOptions,
    createCanvasPainter,
    type PainterAction,
    type PainterActionMap,
    type PainterCanvas,
    type PainterGetMap,
    type PaintFunction,
    type PaintMark,
    type PaintState,
    type PaintStats,
    paintMark,
} from "./canvas/create-canvas-painter.ts";
export {
    type CrosshairPainter,
    type CrosshairPainterAction,
    type CrosshairPainterActionMap,
    type CrosshairPainterGetMap,
    type CrosshairPainterOptions,
    type CrosshairPaintFunction,
    type CrosshairPaintState,
    type CrosshairPaintStats,
    type CrosshairTokens,
    createCrosshairPainter,
} from "./canvas/create-crosshair-painter.ts";
export {
    createMarksPainter,
    type MarksPainter,
    type MarksPainterAction,
    type MarksPainterActionMap,
    type MarksPainterGetMap,
    type MarksPainterOptions,
    type MarksPaintStats,
    type OverlayReason,
} from "./canvas/create-marks-painter.ts";
export { normalizeColor } from "./canvas/normalize-color.ts";
export {
    type ChartTokens,
    parseDash,
    readChartTokens,
    type SeriesTokens,
    TOKEN_NAMES,
} from "./canvas/read-chart-tokens.ts";
export type { ColorScheme } from "./canvas/resolve-light-dark.ts";
export { type TraceContext, traceMark } from "./canvas/trace-mark.ts";
