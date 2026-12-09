// The worker that makes the big scatter sets (`scatter-5m`, `scatter-10m`) off the main thread,
// the same module as the playground's (`charts-datasets`'s `serveScatter`).
import { type ScatterScope, serveScatter } from "charts-datasets";

serveScatter(self as unknown as ScatterScope, () => performance.now());
