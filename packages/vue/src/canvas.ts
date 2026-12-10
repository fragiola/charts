// @fragiola/charts-vue/canvas: the canvas renderer's parts, an opt-in entry mirroring the core's
// `@fragiola/charts/canvas` (Fragiola core-and-adapters.md). The main entry never imports it
// (tests/entries.test.ts), so an app that draws only SVG never ships the painter.
export * from "@fragiola/charts/canvas";
export {
    ChartCanvas,
    type ChartCanvasProps,
    type ChartCanvasSlots,
    type ChartCanvasState,
} from "./canvas/chart-canvas.ts";
export {
    ChartCrosshairCanvas,
    type ChartCrosshairCanvasProps,
    type ChartCrosshairCanvasSlots,
    type ChartCrosshairCanvasState,
} from "./canvas/chart-crosshair-canvas.ts";
export {
    ChartMarksCanvas,
    type ChartMarksCanvasProps,
    type ChartMarksCanvasSlots,
    type ChartMarksCanvasState,
} from "./canvas/chart-marks-canvas.ts";
