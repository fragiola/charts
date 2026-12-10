import type { AxisDescriptor, SeriesDescriptor } from "../model/chart-types.ts";
import { VALUE_FIELD } from "../transform/rank.ts";
import { BASE_FIELD, baseColumnOf } from "./base-column.ts";
import type { SeriesData } from "./series-data.ts";
import { SIZE_FIELD, sizeColumnOf } from "./size-column.ts";

/**
 * The stored fields a series shows beside its values, as the tooltip writes them
 * (`pointValues`): its `base` when it is drawn from it (a range, a floating bar, a rule, not in a
 * stack), else its `size` when it is a bubble; then a ranked series' `value`. Any other field a
 * series stores (an OHLC's `open`, a bin's `x1`, the app's own) is the app's to show.
 */
export function shownFieldsOf(
    series: SeriesDescriptor,
    stored: SeriesData | undefined,
    axes: readonly AxisDescriptor[],
): readonly string[] {
    const fields = stored?.fields;
    if (!fields) return [];
    const shown: string[] = [];
    if (baseColumnOf(series, stored, axes)) shown.push(BASE_FIELD);
    else if (sizeColumnOf(series, stored)) shown.push(SIZE_FIELD);
    if (fields[VALUE_FIELD]) shown.push(VALUE_FIELD);
    return shown;
}
