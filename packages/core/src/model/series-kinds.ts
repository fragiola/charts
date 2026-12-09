// The series kinds, as values: the schema's enum and the rule that a cartesian kind names its
// two axes while a `"layout"` series names none.
import type { CartesianSeriesKind, SeriesKind } from "./chart-types.ts";

export const CARTESIAN_SERIES_KINDS: readonly CartesianSeriesKind[] =
    Object.freeze(["line", "area", "scatter", "bar"]);

const CARTESIAN = new Set<string>(CARTESIAN_SERIES_KINDS);

/** Whether a series kind is drawn on two cartesian axes. */
export function isCartesianKind(kind: SeriesKind): kind is CartesianSeriesKind {
    return CARTESIAN.has(kind);
}
