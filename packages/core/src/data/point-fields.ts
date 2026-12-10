import type { SeriesData } from "./series-data.ts";

/** A point's named values beside its `x` and `y` (`base`, `size`, `open`, ...), by field name. */
export type PointFields = { readonly [name: string]: number };

/**
 * A point's named values: every field of its series at `index` (`{ base }` of a range, the
 * columns `waterfallColumns` writes, ...), a gap as `NaN`; undefined for a series with no fields.
 * What the hover, the focus record and the selection record carry beside `x` and `y`.
 */
export function pointFields(
    series: SeriesData | undefined,
    index: number,
): PointFields | undefined {
    const fields = series?.fields;
    if (!fields) return undefined;
    const values: Record<string, number> = {};
    let any = false;
    for (const name in fields) {
        values[name] = (fields[name] as Float64Array)[index] ?? Number.NaN;
        any = true;
    }
    return any ? values : undefined;
}
