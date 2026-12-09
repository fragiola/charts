// Q7: 10 M clustered points, against ECharts GL and ECharts' canvas on the same data (docs/plan.md,
// Q7). Drawn with the WebGL painter on a hardware GPU (values uploaded once, zoom and pan as
// uniforms) and with the canvas' progressive path otherwise (`kit/gpu`, decision 66);
// `?renderer=` chooses.
import type { ChartDocument } from "@fragiola/charts-react";
import { DOCUMENT, ScatterChart } from "../scatter-300k/scatter-chart.tsx";

/** The documents this scenario mounts (tests/playground-documents.test.ts validates them). */
export const DOCUMENTS: readonly ChartDocument[] = [DOCUMENT];

export default function Scatter10m() {
    return <ScatterChart points={10_000_000} />;
}
