// Q2: 300 k clustered points on a canvas (docs/plan.md, Q2).
import type { ChartDocument } from "@fragiola/charts-react";
import { dataset } from "../../kit/dataset/dataset.ts";
import { DOCUMENT, ScatterChart } from "./scatter-chart.tsx";

/** The documents this scenario mounts (tests/playground-documents.test.ts validates them). */
export const DOCUMENTS: readonly ChartDocument[] = [DOCUMENT];

export default function Scatter300k() {
    return <ScatterChart points={dataset.scatterPoints} />;
}
