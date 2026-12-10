import type { Curve } from "../curve/curve.ts";
import type { AxisDescriptor } from "../model/chart-types.ts";

/** The series kinds a spec takes: the cartesian marks of v1. */
export type SpecSeriesKind = "line" | "area" | "bar" | "scatter" | "rule";

/**
 * A series of a spec: its kind and the fields of the table it reads (two, or three with `base` or
 * `size`).
 */
export interface SeriesSpec {
    readonly kind: SpecSeriesKind;
    /** the field of its x values */
    readonly x: string;
    /** the field of its y values */
    readonly y: string;
    /**
     * a bar's, an area's or a rule's second value field: where each mark starts on its value
     * axis (its store's `fields.base`; a range area's lower edge, a floating bar's start, a
     * rule's other end), a number or a date as the field it measures; ignored in a stack
     */
    readonly base?: string;
    /**
     * a scatter's size field, numbers (its store's `fields.size`): a bubble chart, each point's
     * area proportional to its size (`sizeRange`)
     */
    readonly size?: string;
    /**
     * default: the field it measures (`y`, or `x` for a horizontal bar, rule, line or area),
     * numbered when taken
     */
    readonly id?: string;
    /** piles with the series of the same stack; `true` is the stack named `"stack"` (not a rule) */
    readonly stack?: string | boolean;
    readonly curve?: Curve;
    readonly connectGaps?: boolean;
    /**
     * a line's or an area's way: `"horizontal"` runs along y and measures on x (a vertical
     * profile, a horizontal area), its rows in the order of y, never stacked; default
     * `"vertical"`, never inferred. A bar's and a rule's come from where their category field is
     */
    readonly orientation?: "vertical" | "horizontal";
    /** a sized scatter's radius bounds in CSS pixels, `[min, max]` (default `[2, 24]`) */
    readonly sizeRange?: readonly [number, number];
    readonly hidden?: boolean;
    /**
     * the id of its x axis, to give it one of its own or one it shares by name; default: the
     * axis inferred for its dimension and scale (`"x"`, then `"x-2"`, ...)
     */
    readonly xAxisId?: string;
    /**
     * the id of its y axis: a second value axis is a series naming one (`yAxisId: "rate"`);
     * default: the axis inferred for its dimension and scale (`"y"`, then `"y-2"`, ...)
     */
    readonly yAxisId?: string;
}

/** What a spec may set on an inferred axis: anything of its descriptor but what places it. */
export type AxisSpec = Partial<Omit<AxisDescriptor, "id" | "dimension">>;

/**
 * The least a chart needs: its series, each a kind and two fields of a table. Everything else
 * (scales, axes, domains, categories, orientation, stacking defaults) is inferred from the
 * table by `inferChart`, which writes it all in a normal document.
 */
export interface ChartSpec {
    readonly series: readonly SeriesSpec[];
    /** the chart's time zone (an IANA name or `"UTC"`); default: the host's zone */
    readonly timeZone?: string;
    /** set over what is inferred for the first x axis (`"x"`) */
    readonly x?: AxisSpec;
    /** set over what is inferred for the first y axis (`"y"`) */
    readonly y?: AxisSpec;
    /** set over what is inferred for any axis, by its id (over `x` and `y` for those two) */
    readonly axes?: { readonly [axisId: string]: AxisSpec };
    /**
     * `"fixed"` (default) writes each value axis' `extent` from the table's values; `"data"`
     * leaves it out, so the axis follows the data store as it changes (a stream)
     */
    readonly extents?: "fixed" | "data";
}
