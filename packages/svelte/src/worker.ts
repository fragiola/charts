// @fragiola/charts-svelte/worker: the worker painter's part, an opt-in entry mirroring the core's
// `@fragiola/charts/worker` (decision 18). The main, canvas and WebGL entries never import it
// (tests/entries.test.ts). The app's worker script imports `serveWorkerPainter` from here too,
// bundled with the Svelte plugin in Vite's `worker.plugins` (this entry reaches a `.svelte` file);
// the package has no side effects, so the worker's chunk carries no Svelte.
export * from "@fragiola/charts/worker";
export {
    type ChartWorkerCanvasProps,
    type ChartWorkerCanvasState,
    default as ChartWorkerCanvas,
} from "./worker/chart-worker-canvas.svelte";
