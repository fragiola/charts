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
    type MarkStyle,
    type MarksPainter,
    type MarksPainterOptions,
    type MarksPaintStats,
    type OverlayReason,
} from "./canvas/create-marks-painter.ts";
export { normalizeColor } from "./canvas/normalize-color.ts";
export {
    type BufferLooks,
    type BufferPaintStats,
    type PaintBuffersOptions,
    paintBuffers,
    resolveLooks,
} from "./canvas/paint-buffers.ts";
export {
    circleMask,
    type PointMask,
    parseCanvasColor,
    type RasterRegion,
    type Rgba,
    rasterCounts,
    rasterDensity,
    rasterMask,
    rasterSquares,
    shapeMask,
} from "./canvas/raster-points.ts";
export {
    type ChartTokens,
    type PointShape,
    parseDash,
    readChartTokens,
    type SeriesTokens,
    TOKEN_NAMES,
} from "./canvas/read-chart-tokens.ts";
export {
    type BarsContext,
    type TraceBarsOptions,
    traceBars,
} from "./canvas/trace-bars.ts";
export { type TraceContext, traceMark } from "./canvas/trace-mark.ts";
export {
    type BackingStore,
    backingStore,
    type DeviceSize,
} from "./geometry/backing-store.ts";
