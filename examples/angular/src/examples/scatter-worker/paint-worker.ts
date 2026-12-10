// The worker of this example's painter: it serves the canvas the page hands it. The `/worker`
// entry is a plain module, so this bundle holds the painter and nothing of React.
import { serveWorkerPainter } from "@fragiola/charts-angular/worker";

// the worker's global scope is the port the page posts to
serveWorkerPainter(self, { now: () => performance.now() });
