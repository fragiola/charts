// @fragiola/charts-svelte/canvas: the canvas renderer's parts, an opt-in entry mirroring the
// core's `@fragiola/charts/canvas` (Fragiola core-and-adapters.md). The main entry never imports
// it (tests/entries.test.ts), so an app that draws only SVG never ships the painter.
export * from "@fragiola/charts/canvas";
export {
    type ChartCanvasProps,
    type ChartCanvasState,
    default as ChartCanvas,
} from "./canvas/chart-canvas.svelte";
export {
    type ChartCrosshairCanvasProps,
    type ChartCrosshairCanvasState,
    default as ChartCrosshairCanvas,
} from "./canvas/chart-crosshair-canvas.svelte";
export {
    type ChartMarksCanvasProps,
    type ChartMarksCanvasState,
    default as ChartMarksCanvas,
} from "./canvas/chart-marks-canvas.svelte";
