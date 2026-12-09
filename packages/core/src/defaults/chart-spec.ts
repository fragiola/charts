import type { Curve } from "../curve/curve.ts";
import type { AxisDescriptor } from "../model/chart-types.ts";

/** The series kinds a spec takes: the cartesian marks of v1. */
export type SpecSeriesKind = "line" | "area" | "bar" | "scatter";

/** A series of a spec: its kind and the two fields of the table it reads. */
export interface SeriesSpec {
    readonly kind: SpecSeriesKind;
    /** the field of its x values */
    readonly x: string;
    /** the field of its y values */
    readonly y: string;
    /** default: the field it measures (`y`, or `x` for a horizontal bar), numbered when taken */
    readonly id?: string;
    /** piles with the series of the same stack; `true` is the stack named `"stack"` */
    readonly stack?: string | boolean;
    readonly curve?: Curve;
    readonly connectGaps?: boolean;
    readonly hidden?: boolean;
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
    /**
     * `"fixed"` (default) writes each value axis' `extent` from the table's values; `"data"`
     * leaves it out, so the axis follows the data store as it changes (a stream)
     */
    readonly extents?: "fixed" | "data";
}
