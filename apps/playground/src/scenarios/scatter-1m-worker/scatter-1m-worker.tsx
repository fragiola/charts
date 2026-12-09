// Q7: `scatter-1m` painted in a worker (the canvas handed over with `transferControlToOffscreen`),
// so the main thread keeps the engine, the DOM marks and one small message per frame
// (docs/plan.md, Q7). Without OffscreenCanvas it paints on the main thread.
import type { ChartDocument } from "@fragiola/charts-react";
import { dataset } from "../../kit/dataset/dataset.ts";
import { DOCUMENT, ScatterChart } from "../scatter-300k/scatter-chart.tsx";

/** The documents this scenario mounts (tests/playground-documents.test.ts validates them). */
export const DOCUMENTS: readonly ChartDocument[] = [DOCUMENT];

export default function Scatter1mWorker() {
    return <ScatterChart points={dataset.scatter1mPoints} renderer="worker" />;
}
