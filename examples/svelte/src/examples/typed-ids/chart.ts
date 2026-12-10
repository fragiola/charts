// The chart's ids, declared once. Everything in this example that names a series or an axis is
// checked against these two unions: the document, the data, the parts, the hooks, the commands.
// It is types only: nothing here exists at run time but the document and the data.
import {
    type ChartDocument,
    createChartData,
    typedChart,
} from "@fragiola/charts-svelte";

export type Types = {
    seriesId: "revenue" | "cost";
    axisId: "month" | "amount";
};

/** The `Chart` parts with the registry bound: the same components, under a narrower type. */
export const Chart = typedChart<Types>();

/** A record over the registry covers every series: `NAMES[id]` is a string, never undefined. */
export const NAMES: Record<Types["seriesId"], string> = {
    revenue: "Revenue",
    cost: "Cost",
};

// an axis a series names must be one of the registry's, or this does not compile
export const DOCUMENT: ChartDocument<Types> = {
    version: 1,
    axes: [
        { id: "month", dimension: "x", scale: "time", timeZone: "UTC" },
        { id: "amount", dimension: "y", scale: "linear", nice: true },
    ],
    series: [
        { id: "revenue", kind: "line", xAxisId: "month", yAxisId: "amount" },
        { id: "cost", kind: "line", xAxisId: "month", yAxisId: "amount" },
    ],
};

const REVENUE = [42, 48, 45, 57, 63, 61, 72, 69, 78, 84, 81, 93];
const COST = [30, 31, 36, 38, 41, 47, 46, 52, 51, 55, 60, 62];

/** Twelve months of 2025, in thousands: `data.set` takes only the registry's series ids. */
export function finance() {
    const data = createChartData<Types>();
    const months = REVENUE.map((_, month) => Date.UTC(2025, month, 1));
    data.set("revenue", { x: months, y: REVENUE });
    data.set("cost", { x: months, y: COST });
    return data;
}
