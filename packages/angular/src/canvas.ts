// @fragiola/charts-angular/canvas: the canvas renderer's parts, an opt-in entry mirroring the
// core's `@fragiola/charts/canvas` (Fragiola core-and-adapters.md). The main entry never imports
// it (tests/entries.test.ts), so an app that draws only SVG never ships the painter.
export * from "@fragiola/charts/canvas";
export { ChartCanvas, type ChartCanvasState } from "./canvas/chart-canvas.ts";
export {
    ChartCrosshairCanvas,
    type ChartCrosshairCanvasState,
} from "./canvas/chart-crosshair-canvas.ts";
export {
    ChartMarksCanvas,
    type ChartMarksCanvasState,
} from "./canvas/chart-marks-canvas.ts";
