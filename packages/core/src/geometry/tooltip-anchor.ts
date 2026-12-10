// What a tooltip is anchored on and which values it shows, for the tooltip part of every adapter
// (Epic #43: moved from packages/react's `Chart.Tooltip`).
import { BASE_FIELD } from "../data/base-column.ts";
import { SIZE_FIELD } from "../data/size-column.ts";
import type { Hover, HoverTarget, SeriesView } from "../engine/engine-types.ts";
import type { ChartTypes } from "../model/chart-types.ts";
import { VALUE_FIELD } from "../transform/rank.ts";

/**
 * The anchor of a tooltip: with `scope: "point"`, the point (a bubble's with its radius `r`, so
 * `placeTooltip` opens it past its edge); with `"axis"` (every series at a place), the place
 * along the axis the series are laid on, and the pointer across it.
 */
export function tooltipAnchor(
    scope: "point" | "axis",
    hover: Hover,
    target: HoverTarget,
    series: SeriesView | undefined,
): { readonly x: number; readonly y: number; readonly r?: number } {
    if (scope === "point") {
        return target.r !== undefined
            ? { x: target.px, y: target.py, r: target.r }
            : { x: target.px, y: target.py };
    }
    // a horizontal bar or rule is laid along y
    const horizontal = series?.orientation === "horizontal";
    return horizontal
        ? { x: hover.x, y: target.py }
        : { x: target.px, y: hover.y };
}

/**
 * The fields `pointValues` shows beside a point's value: a range's `base`, a bubble's `size`, a
 * ranked series' `value` (`data-field` on a tooltip's value; `Chart.TooltipValue`'s `field`).
 */
export type PointValueField = "base" | "size" | "value";

/**
 * One more value of a point that its series draws or was made from (a range's `base`, a
 * bubble's `size`, a ranked series' `value`), with its axis.
 */
export interface PointFieldValue<T extends ChartTypes = ChartTypes> {
    /** the store field it is (`data-field` on the tooltip's value) */
    readonly field: PointValueField;
    /**
     * the axis it is on (a range's `base`: the series' value axis), whose format writes it; a
     * bubble's `size` and a ranked series' `value` have no axis of their own and are written by
     * the value axis' format, as the data table writes them; undefined: none
     */
    readonly axisId: T["axisId"] | undefined;
    readonly value: number;
}

/** A point's values as its series reads them, each with its axis. */
export interface PointValues<T extends ChartTypes = ChartTypes> {
    /**
     * the axis the series is laid along (a horizontal bar's or rule's: its y axis), and the place
     * on it
     */
    readonly alongAxisId: T["axisId"] | undefined;
    /** a bar's place is its category's band: its index (a bar on a time axis: its value) */
    readonly along: number;
    /** the axis the series measures on, and the value */
    readonly valueAxisId: T["axisId"] | undefined;
    readonly value: number;
    /**
     * the point's other values its series draws, in order: a ranged bar's, area's or rule's `base`
     * (where it starts on the value axis; left out in a stack, which places it), a sized
     * scatter's `size` (a bubble's), then the `value` a series made by `rankColumns` was ranked
     * by; empty for the others
     */
    readonly fields: readonly PointFieldValue<T>[];
}

const NO_FIELDS: readonly PointFieldValue[] = Object.freeze([]);

/**
 * A point's place along its series' axis, its measured value, and the other values its series
 * draws or was made from (`base`, `size`, `value`).
 */
export function pointValues<T extends ChartTypes = ChartTypes>(
    point: HoverTarget<T>,
    series: SeriesView<T> | undefined,
): PointValues<T> {
    const horizontal = series?.orientation === "horizontal";
    const valueAxisId = horizontal ? series?.xAxisId : series?.yAxisId;
    const base = point.fields?.[BASE_FIELD];
    const size = point.fields?.[SIZE_FIELD];
    const own = point.fields?.[VALUE_FIELD];
    const ranged =
        base !== undefined &&
        (series?.kind === "bar" ||
            series?.kind === "area" ||
            series?.kind === "rule") &&
        series.stack === undefined;
    const fields: PointFieldValue<T>[] = [];
    if (ranged)
        fields.push({ field: BASE_FIELD, axisId: valueAxisId, value: base });
    else if (size !== undefined && series?.kind === "scatter")
        fields.push({ field: SIZE_FIELD, axisId: valueAxisId, value: size });
    if (own !== undefined)
        fields.push({ field: VALUE_FIELD, axisId: valueAxisId, value: own });
    return {
        alongAxisId: horizontal ? series?.yAxisId : series?.xAxisId,
        along:
            series?.kind === "bar" && series.barInterval === undefined
                ? point.index
                : horizontal
                  ? point.y
                  : point.x,
        valueAxisId,
        value: horizontal ? point.x : point.y,
        fields:
            fields.length > 0
                ? fields
                : (NO_FIELDS as readonly PointFieldValue<T>[]),
    };
}
