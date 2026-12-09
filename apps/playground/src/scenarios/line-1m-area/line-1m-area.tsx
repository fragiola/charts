import type { ChartDocument } from "@fragiola/charts-react";
import { chartDocument, LineChart1m } from "../line-1m/line-chart-1m.tsx";

/** The documents this scenario mounts (tests/playground-documents.test.ts validates them). */
export const DOCUMENTS: readonly ChartDocument[] = [chartDocument("area")];

export default function Line1mArea() {
    return <LineChart1m kind="area" />;
}
