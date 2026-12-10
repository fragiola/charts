// One value of an axis as the app's formatter writes it: what a tooltip's default values and a
// data table's default cells show (`ChartFormat.value` in every adapter). Moved from the React,
// Vue and Angular tooltips and tables (decisions 200 and 204) in Epic #51, before the Svelte
// adapter wrote it a seventh time.
import type { AxisDescriptor } from "../model/chart-types.ts";
import type { AxisView } from "./engine-types.ts";

/** What a value formatter is given beside the axis: a band axis' categories, from its descriptor. */
export interface AxisValueTextOptions {
    readonly categories?: readonly string[];
}

/** A formatter of one value of an axis (an adapter's `ChartFormat`). */
export interface AxisValueTextFormat {
    readonly value: (
        axis: AxisView,
        value: number,
        options: AxisValueTextOptions,
    ) => string;
}

/**
 * One value of an axis, written by `format` with the axis' categories when it has them (a band
 * tick's label is its category): empty without a format, without an axis id, or for an axis the
 * view does not draw.
 */
export function axisValueText(
    format: AxisValueTextFormat | undefined,
    axisBy: { readonly [axisId: string]: AxisView | undefined } | undefined,
    axes: readonly AxisDescriptor[] | undefined,
    axisId: string | undefined,
    value: number,
): string {
    if (!format || axisId === undefined) return "";
    const axis = axisBy?.[axisId];
    if (!axis) return "";
    const categories = axes?.find((entry) => entry.id === axisId)?.categories;
    return format.value(axis, value, categories ? { categories } : {});
}
