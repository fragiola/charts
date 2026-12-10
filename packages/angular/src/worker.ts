// @fragiola/charts-angular/worker: the worker painter's part, an opt-in entry mirroring the core's
// `@fragiola/charts/worker` (decision 18). The main, canvas and WebGL entries never import it
// (tests/entries.test.ts).
export * from "@fragiola/charts/worker";
export {
    ChartWorkerCanvas,
    type ChartWorkerCanvasState,
} from "./worker/chart-worker-canvas.ts";
