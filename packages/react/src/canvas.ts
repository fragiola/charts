// @fragiola/charts-react/canvas: the canvas renderer's part, an opt-in entry mirroring the core's
// `@fragiola/charts/canvas` (Fragiola core-and-adapters.md). The main entry never imports it
// (tests/canvas-entry.test.tsx), so an app that draws only SVG never ships the painter.
export * from "@fragiola/charts/canvas";
export {
    ChartCanvas,
    type ChartCanvasProps,
    type ChartCanvasState,
} from "./canvas/chart-canvas.tsx";
export {
    ChartCrosshairCanvas,
    type ChartCrosshairCanvasProps,
    type ChartCrosshairCanvasState,
} from "./canvas/chart-crosshair-canvas.tsx";
export {
    ChartMarksCanvas,
    type ChartMarksCanvasProps,
    type ChartMarksCanvasState,
} from "./canvas/chart-marks-canvas.tsx";
