// The worker of the worker painter (`scatter-1m-worker`): it serves the canvas the page hands it.
import { serveWorkerPainter } from "@fragiola/charts/worker";

serveWorkerPainter(self, { now: () => performance.now() });
