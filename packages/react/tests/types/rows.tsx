// Type fixtures of the few-lines path (compiled by `pnpm typecheck`, never run): what
// `Chart.Root` takes as `rows`, `columns`, `table`, `series`, `axes`, `extents`, `format` and
// its size is typed; a mistake in one of them is a compile error.
//
// A field a series names (`x`, `y`, `base`, `size`) is a field of the rows when both are typed:
// the root infers the rows' type and the series' fields, and a field no row has fails to compile
// on `rows` (Epic #68, Issue #67). Series typed with any `string` (`SeriesSpec[]`) check nothing:
// such a field is found when the chart is inferred, `onIssues` and `data-invalid`
// (tests/rows.test.tsx), never thrown.
import type * as React from "react";
import { chartFormat } from "../../src/format.ts";
import {
    Chart,
    type ChartFormat,
    createDataTable,
    defineSeries,
    type SeriesSpec,
    typedChart,
    useChartFormat,
    type ValidationIssue,
} from "../../src/index.ts";

/** Uses values, so fixtures do not trip noUnusedLocals. */
function use(..._values: unknown[]): void {}

interface Sale {
    readonly month: string;
    readonly day: Date;
    readonly revenue: number;
    readonly cost: number | null;
}

const SALES: readonly Sale[] = [
    { month: "Jan", day: new Date(0), revenue: 120, cost: 80 },
    { month: "Feb", day: new Date(1), revenue: 180, cost: null },
];

const TYPED = defineSeries<Sale>()([
    { kind: "line", x: "month", y: "revenue" },
    { kind: "bar", x: "month", y: "cost" },
]);
const Typed = typedChart<{ seriesId: "revenue" | "cost"; axisId: "x" | "y" }>();

const SERIES: readonly SeriesSpec[] = [
    { kind: "line", x: "month", y: "revenue" },
    { kind: "bar", x: "month", y: "cost", stack: "money", yAxisId: "y" },
    { kind: "area", x: "day", y: "revenue", curve: "monotone", id: "trend" },
];

export function Rows(): React.ReactElement {
    return (
        <>
            {/* rows: a readonly array of the app's own records, as they are */}
            <Chart.Root
                rows={SALES}
                series={SERIES}
                axes={{
                    y: { tickCount: 4, nice: true },
                    x: { bandPadding: 0 },
                }}
                timeZone="UTC"
                extents="data"
                aspect={16 / 9}
                insets={{ start: 56 }}
                format={chartFormat({ locale: "pt-BR", notation: "compact" })}
                onIssues={(issues) => {
                    const first: ValidationIssue | undefined = issues[0];
                    const path: string | undefined = first?.path;
                    use(path);
                    // @ts-expect-error: the issues are read, not changed
                    issues.push({ path: "/", message: "" });
                }}
            />
            {/* an inline literal, and a size in pixels or as a CSS length */}
            <Chart.Root
                rows={[{ x: 1, y: 2 }]}
                series={[{ kind: "scatter", x: "x", y: "y" }]}
                width={480}
                height="20rem"
            />
            {/* columns: plain arrays and typed arrays, by field */}
            <Chart.Root
                columns={{
                    day: ["2026-01-05", "2026-01-06"],
                    when: [new Date(0), new Date(1)],
                    value: new Float64Array([1, 2]),
                    other: [1, null, undefined],
                }}
                series={[{ kind: "line", x: "day", y: "value" }]}
            />
            {/* a table the app typed, its fields named by the row's keys */}
            <Chart.Root
                table={createDataTable(SALES, {
                    types: { day: "time" },
                    fields: { month: "month", profit: (row) => row.revenue },
                })}
                series={[{ kind: "bar", x: "month", y: "profit" }]}
            />
            <Chart.Root
                // @ts-expect-error: "profit" is not a field of the rows
                rows={SALES}
                series={[{ kind: "line", x: "month", y: "profit" }]}
            />
            <Chart.Root
                // @ts-expect-error: base and size are fields of the rows too
                rows={SALES}
                series={[
                    { kind: "bar", x: "month", y: "revenue", base: "low" },
                ]}
            />
            {/* a list typed by defineSeries, and one typed with any string, which checks nothing */}
            <Chart.Root rows={SALES} series={TYPED} />
            <Chart.Root
                rows={SALES}
                series={[
                    { kind: "line", x: "month", y: "profit" } as SeriesSpec,
                ]}
            />
            {/* an inline literal: its own fields, extra ones included */}
            <Chart.Root
                rows={[{ x: 1, y: 2, note: "a" }]}
                series={[{ kind: "scatter", x: "x", y: "y" }]}
            />
            <Chart.Root
                // @ts-expect-error: a typo in an inline literal's field
                rows={[{ x: 1, y: 2 }]}
                series={[{ kind: "scatter", x: "x", y: "why" }]}
            />
            {/* typedChart's root is generic over the rows too */}
            <Typed.Root rows={SALES} series={TYPED} />
            <Typed.Root
                // @ts-expect-error: "profit" is not a field of the rows
                rows={SALES}
                series={[{ kind: "line", x: "month", y: "profit" }]}
            />

            {/* @ts-expect-error: rows are objects, not values */}
            <Chart.Root rows={[1, 2, 3]} series={SERIES} />
            {/* @ts-expect-error: rows are an array, not one record */}
            <Chart.Root rows={{ month: "Jan", revenue: 1 }} series={SERIES} />
            {/* @ts-expect-error: a column holds numbers, strings and dates */}
            <Chart.Root columns={{ flag: [true, false] }} series={SERIES} />
            {/* @ts-expect-error: a table is made by createDataTable, not the rows */}
            <Chart.Root table={SALES} series={SERIES} />
            <Chart.Root
                rows={SALES}
                // @ts-expect-error: a series names its y field
                series={[{ kind: "line", x: "month" }]}
            />
            <Chart.Root
                rows={SALES}
                // @ts-expect-error: a typo in a kind
                series={[{ kind: "lines", x: "month", y: "revenue" }]}
            />
            <Chart.Root
                rows={SALES}
                series={[
                    // @ts-expect-error: a field is named, not read by a function
                    { kind: "line", x: "month", y: (row: Sale) => row.cost },
                ]}
            />
            <Chart.Root
                rows={SALES}
                // @ts-expect-error: a typo in a series option
                series={[{ kind: "line", x: "month", y: "cost", stak: true }]}
            />
            <Chart.Root
                rows={SALES}
                series={[
                    // @ts-expect-error: a typo in a curve
                    { kind: "line", x: "month", y: "cost", curve: "wavy" },
                ]}
            />
            <Chart.Root
                rows={SALES}
                series={SERIES}
                // @ts-expect-error: an axis' place is inferred, never set
                axes={{ y: { dimension: "x" } }}
            />
            <Chart.Root
                rows={SALES}
                series={SERIES}
                // @ts-expect-error: a typo in an axis option
                axes={{ y: { tickCounts: 4 } }}
            />
            {/* @ts-expect-error: the extents are "fixed" or "data" */}
            <Chart.Root rows={SALES} series={SERIES} extents="auto" />
            {/* @ts-expect-error: the aspect is a number (16 / 9), not a CSS ratio */}
            <Chart.Root rows={SALES} series={SERIES} aspect="16 / 9" />
            <Chart.Root
                rows={SALES}
                series={SERIES}
                // @ts-expect-error: a format is made by chartFormat, not its options
                format={{ locale: "en" }}
            />
        </>
    );
}

// rows typed as a union: a field some members have is a field of the rows
type Online = { quarter: string; online: number; returns: number };
type Store = { quarter: string; online: number };
declare const MIXED: readonly (Online | Store)[];

export function UnionRows(): React.ReactNode {
    return (
        <>
            <Chart.Root
                rows={MIXED}
                series={[{ kind: "line", x: "quarter", y: "returns" }]}
            />
            <Chart.Root
                // @ts-expect-error: a field no member of the rows has
                rows={MIXED}
                series={[{ kind: "line", x: "quarter", y: "refunds" }]}
            />
        </>
    );
}

export function Format(): null {
    const format: ChartFormat | undefined = useChartFormat();
    // @ts-expect-error: without a `format` on the root there is none
    const always: ChartFormat = useChartFormat();
    // @ts-expect-error: a typo in a notation
    chartFormat({ notation: "compat" });
    use(format, always);
    return null;
}
