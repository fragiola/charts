// Q7: the scatter chart at 1 M clustered points (the same chart as `scatter-300k`), against
// ECharts and uPlot on the same data (docs/plan.md, Q7).
import type { ChartDocument } from "@fragiola/charts-react";
import { dataset } from "../../kit/dataset/dataset.ts";
import { DOCUMENT, ScatterChart } from "../scatter-300k/scatter-chart.tsx";

/** The documents this scenario mounts (tests/playground-documents.test.ts validates them). */
export const DOCUMENTS: readonly ChartDocument[] = [DOCUMENT];

export default function Scatter1m() {
    return <ScatterChart points={dataset.scatter1mPoints} />;
}
