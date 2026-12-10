// @fragiola/charts/worker: the worker painter, an opt-in entry like `@fragiola/charts/canvas` (decision 18).
// The page side (`createWorkerPainter`) and the worker side (`serveWorkerPainter`, called by the
// app's worker script with its `self`). The main entry never imports it (tests/worker/entry.test.ts).
export type { AxisLine } from "./canvas/axis-line.ts";
export {
    createWorkerPainter,
    type WorkerCanvas,
    type WorkerPainter,
    type WorkerPainterAction,
    type WorkerPainterActionMap,
    type WorkerPainterGetMap,
    type WorkerPainterOptions,
    type WorkerPaintStats,
    type WorkerUnsupported,
} from "./worker/create-worker-painter.ts";
export {
    type ServeWorkerPainterOptions,
    serveWorkerPainter,
} from "./worker/serve-worker-painter.ts";
export { type WorkerPainterHost, workerHostOf } from "./worker/worker-host.ts";
export type {
    ToWorker,
    WorkerFrame,
    WorkerLayer,
    WorkerPainted,
    WorkerPath,
    WorkerPort,
    WorkerSnapshot,
} from "./worker/worker-protocol.ts";
