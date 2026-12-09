import type { AxisView } from "../engine/engine-types.ts";
import { formatNumberTicks } from "./format-number-ticks.ts";
import type { FormatOptions, NumberNotation } from "./format-options.ts";
import { formatTimeTicks } from "./format-time-ticks.ts";

export interface AxisTickOptions extends FormatOptions {
    /** the zone a time axis' dates are written in; default: the axis' own (its ticks' wall clock) */
    readonly timeZone?: string;
    /** a band axis' categories (its descriptor's): a tick's label is its category */
    readonly categories?: readonly string[];
    /** how a linear or a log axis' numbers are written (default `"standard"`) */
    readonly notation?: NumberNotation;
}

/** A tick with its label, as lines the app renders one under the other. */
export interface AxisTickLabel {
    readonly value: number;
    /** the tick's pixel along the axis */
    readonly position: number;
    readonly lines: readonly string[];
}

/**
 * The labels of any axis' ticks, by its scale: a time axis' multi-level labels
 * (`formatTimeTicks`), a band axis' categories (the app's own strings), a linear or a log axis'
 * numbers at the precision of their step (`formatNumberTicks`).
 */
export function formatAxisTicks(
    axis: AxisView,
    options: AxisTickOptions = {},
): AxisTickLabel[] {
    const values = axis.ticks.map((tick) => tick.value);
    let lines: readonly (readonly string[])[];
    if (axis.scale.kind === "band") {
        lines = values.map((value) => [options.categories?.[value] ?? ""]);
    } else if (axis.interval) {
        // on the wall clock the ticks were placed on (the axis' zone), unless one is given
        const timeZone =
            options.timeZone ??
            (axis.scale.kind === "time" ? axis.scale.timeZone : undefined);
        lines = formatTimeTicks(values, axis.interval, {
            ...options,
            ...(timeZone !== undefined ? { timeZone } : {}),
        }).map((label) => label.lines);
    } else {
        lines = formatNumberTicks(values, options).map((label) => [label]);
    }
    return axis.ticks.map((tick, index) => ({
        value: tick.value,
        position: tick.position,
        lines: lines[index] ?? [],
    }));
}
