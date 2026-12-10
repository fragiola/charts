// The chart's ids, from the spec itself. On the rows path the model names a series after the
// field it measures (its `y`; a horizontal bar's `x`) and the axes `x` and `y`, so the registry
// is read from the `series` list: a field added there is a series id everywhere at once, and
// nothing is written twice. A root given a value typed by it (a `[(selection)]` of
// `PointRef<Types>`) takes the registry, and an injection function takes it as its type argument.
// `defineSeries<Sale>()` checks the list against the rows' type: a field the rows do not have
// (`"store"`) does not compile.
import { defineSeries } from "@fragiola/charts-angular";

/** A row: a quarter and its sales, in thousands of dollars per channel. */
export interface Sale {
    readonly quarter: string;
    readonly online: number;
    readonly stores: number;
}

/** One row per quarter: a string field is a band axis, the two number fields are bars. */
export const SALES: readonly Sale[] = [
    { quarter: "Q1", online: 64, stores: 120 },
    { quarter: "Q2", online: 81, stores: 132 },
    { quarter: "Q3", online: 97, stores: 128 },
    { quarter: "Q4", online: 118, stores: 151 },
];

export const SERIES = defineSeries<Sale>()([
    { kind: "bar", x: "quarter", y: "online" },
    { kind: "bar", x: "quarter", y: "stores" },
]);

export type Types = {
    /** "online" | "stores": the fields the series measure */
    seriesId: (typeof SERIES)[number]["y"];
    /** the axes the rows path infers */
    axisId: "x" | "y";
};

/** A record over the registry covers every series: `NAMES[id]` is a string, never undefined. */
export const NAMES: Record<Types["seriesId"], string> = {
    online: "Online",
    stores: "Stores",
};
