import type { ChartDocument } from "@fragiola/charts-react";
import { chartDocument, LineChart1m } from "./line-chart-1m.tsx";

/** The documents this scenario mounts (tests/playground-documents.test.ts validates them). */
export const DOCUMENTS: readonly ChartDocument[] = [chartDocument("line")];

export default function Line1m() {
    return <LineChart1m kind="line" />;
}
