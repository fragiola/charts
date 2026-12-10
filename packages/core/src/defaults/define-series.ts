import type { FieldOf, SeriesSpec } from "./chart-spec.ts";

/**
 * The series of a chart from rows, checked against the rows' type: a field the rows do not have
 * is a compile error, and the list keeps its literal fields (a registry can read its series ids
 * from it). At run time it returns the list it is given.
 *
 * ```ts
 * type Sale = { quarter: string; online: number; stores: number };
 * const series = defineSeries<Sale>()([
 *     { kind: "bar", x: "quarter", y: "online" },
 *     { kind: "bar", x: "quarter", y: "store" }, // a compile error
 * ]);
 * ```
 *
 * Two calls, so the row type is given and the list's own type is still inferred.
 */
export function defineSeries<Row extends object>(): <
    const S extends readonly SeriesSpec<FieldOf<Row>>[],
>(
    series: S & NoUnknownOptions<S>,
) => S {
    return identity;
}

/**
 * Each series of the list with no option a `SeriesSpec` does not have: an inferred list is not
 * checked for unknown keys on its own, so a typo (`stak`) would pass.
 */
type NoUnknownOptions<S extends readonly object[]> = {
    readonly [I in keyof S]: {
        readonly [K in Exclude<keyof S[I], keyof SeriesSpec>]: never;
    };
};

const identity = <S>(series: S): S => series;
