// Type fixtures (compiled by `pnpm typecheck`, never run): a spec's fields typed by its rows
// (`SeriesSpec<F>`, `defineSeries<Row>()`), and a document's `id` required by a registry that
// names its ids, optional without one (Epic #68, Issue #67).
import type { FieldOf, SeriesSpec } from "../../src/defaults/chart-spec.ts";
import { defineSeries } from "../../src/defaults/define-series.ts";
import { inferChart } from "../../src/defaults/infer-chart.ts";
import type {
    AxisJson,
    ChartDocument,
    SeriesJson,
} from "../../src/model/chart-types.ts";

/** Uses values, so fixtures do not trip noUnusedLocals. */
function use(..._values: unknown[]): void {}

interface Sale {
    readonly quarter: string;
    readonly low: number;
    readonly high: number;
    readonly people: number;
}

// the rows' fields, and any string for a row type that names none
const fields: FieldOf<Sale>[] = ["quarter", "low", "high", "people"];
// @ts-expect-error: "price" is not a field of the rows
const typo: FieldOf<Sale> = "price";
const any: FieldOf<object> = "anything";
const record: FieldOf<Record<string, number>> = "anything";
use(fields, typo, any, record);

export const SERIES = defineSeries<Sale>()([
    { kind: "bar", x: "quarter", y: "high", base: "low" },
    { kind: "scatter", x: "low", y: "high", size: "people", id: "bubbles" },
]);
// the list keeps its literal fields: a registry reads its series ids from it
const first: "high" = SERIES[0].y;
use(first);

defineSeries<Sale>()([
    // @ts-expect-error: a typo in a row field
    { kind: "line", x: "quarter", y: "hihg" },
]);
defineSeries<Sale>()([
    // @ts-expect-error: base and size are fields of the rows too
    { kind: "bar", x: "quarter", y: "high", base: "lo" },
]);
defineSeries<Sale>()([
    // @ts-expect-error: base and size are fields of the rows too
    { kind: "scatter", x: "low", y: "high", size: "persons" },
]);
defineSeries<Sale>()([
    // @ts-expect-error: a typo in a series option
    { kind: "bar", x: "quarter", y: "high", stak: "total" },
]);
// rows typed as a union name the fields of all their members
type Online = { readonly quarter: string; readonly online: number };
type Store = { readonly quarter: string; readonly stores: number };
const unionField: FieldOf<Online | Store> = "online";
use(unionField);
defineSeries<Online | Store>()([
    { kind: "bar", x: "quarter", y: "online" },
    { kind: "bar", x: "quarter", y: "stores" },
]);
defineSeries<Online | Store>()([
    // @ts-expect-error: a field no member has
    { kind: "bar", x: "quarter", y: "warehouse" },
]);
// the other options keep their types
defineSeries<Sale>()([
    // @ts-expect-error: an orientation is vertical or horizontal
    { kind: "line", x: "quarter", y: "high", orientation: "sideways" },
]);

const typed: SeriesSpec<FieldOf<Sale>> = {
    kind: "area",
    x: "quarter",
    y: "high",
    base: "low",
    orientation: "vertical",
};
// a typed spec is a spec: inferChart takes it
use((table: Parameters<typeof inferChart>[1]) =>
    inferChart({ series: [typed, ...SERIES] }, table),
);

type Named = { seriesId: "revenue" | "cost"; axisId: "time" | "amount" };

export const NAMED: ChartDocument<Named> = {
    version: 1,
    axes: [
        { id: "time", dimension: "x", scale: "time" },
        // @ts-expect-error: a registry that names its axes needs each axis' id
        { dimension: "y", scale: "linear" },
    ],
    series: [
        { id: "revenue", kind: "line", xAxisId: "time", yAxisId: "amount" },
        // @ts-expect-error: a registry that names its series needs each series' id
        { kind: "line", xAxisId: "time", yAxisId: "amount" },
    ],
};

// without a registry (any string), the model names what has no id
export const UNNAMED: ChartDocument = {
    version: 1,
    axes: [
        { dimension: "x", scale: "linear" },
        { id: "y", dimension: "y", scale: "linear" },
    ],
    series: [{ kind: "line", xAxisId: "x", yAxisId: "y" }],
};
const series: SeriesJson = { kind: "scatter", xAxisId: "x", yAxisId: "y" };
const axis: AxisJson = { dimension: "x", scale: "band" };
const namedSeries: SeriesJson<Named>["id"] = "cost";
use(series, axis, namedSeries);
