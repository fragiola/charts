// The inference's one reading of a spec over a table: which column each series reads, which
// axes they share, and what is wrong. `inferChart` writes the document from it,
// `fillChartData` the store, `validateChartSpec` returns its issues.
import type { DataColumn, DataTable } from "../data/create-data-table.ts";
import type { ScaleKind } from "../model/chart-types.ts";
import { seriesNoun } from "../model/series-kinds.ts";
import type { ValidationIssue } from "../schema/json-schema.ts";
import type { ChartSpec, SeriesSpec } from "./chart-spec.ts";

export interface PlannedAxis {
    readonly id: string;
    readonly dimension: "x" | "y";
    readonly scale: ScaleKind;
    readonly categories?: readonly string[];
    /** it is the value axis of a series (what a bar or an area measures, a point's position) */
    measured: boolean;
    /** a line or an area runs along it: it keeps the data's own ends */
    spanned: boolean;
    /** a series measured on it is in a stack */
    stacked: boolean;
}

export interface PlannedSeries {
    readonly spec: SeriesSpec;
    readonly id: string;
    readonly x: DataColumn;
    readonly y: DataColumn;
    /** the column of its `base` field (`SeriesSpec.base`) */
    readonly base: DataColumn | undefined;
    /** the column of its `size` field (`SeriesSpec.size`) */
    readonly size: DataColumn | undefined;
    readonly xAxisId: string;
    readonly yAxisId: string;
    /** a horizontal bar, rule, line or area: laid along y, measured on x */
    readonly horizontal: boolean;
    readonly stack: string | undefined;
}

export interface ChartPlan {
    readonly issues: ValidationIssue[];
    /** the series with no issue, in the spec's order */
    readonly series: PlannedSeries[];
    readonly axes: PlannedAxis[];
}

const KINDS = new Set(["line", "area", "bar", "scatter", "rule"]);
const SCALE_OF = { number: "linear", time: "time", category: "band" } as const;

/** The first row at which a column is not ascending (or has no value), if any. */
function firstDescent(values: Float64Array): number {
    for (let i = 0; i < values.length; i++) {
        const value = values[i] as number;
        if (Number.isNaN(value) || (i > 0 && value < (values[i - 1] as number)))
            return i;
    }
    return -1;
}

export function planChart(spec: ChartSpec, table: DataTable): ChartPlan {
    const issues: ValidationIssue[] = [];
    const series: PlannedSeries[] = [];
    const axes: PlannedAxis[] = [];
    const axisByKey = new Map<string, PlannedAxis>();
    const ids = new Map<string, number>();

    /** The axis a series' field is on: the one it names, else one per dimension and scale. */
    const axisFor = (
        dimension: "x" | "y",
        column: DataColumn,
        field: string,
        named: string | undefined,
    ): PlannedAxis | undefined => {
        const scale = SCALE_OF[column.type];
        // a band axis is one category field's; the other scales are shared by every field
        const key =
            named !== undefined
                ? `#${named}`
                : `${dimension}:${scale}:${scale === "band" ? field : ""}`;
        let axis =
            axisByKey.get(key) ??
            (named !== undefined
                ? axes.find((entry) => entry.id === named)
                : undefined);
        if (!axis) {
            let id = named;
            // the first free of `x`, `x-2`, `x-3`, ...
            let count = 0;
            while (id === undefined) {
                count += 1;
                const free = count === 1 ? dimension : `${dimension}-${count}`;
                if (!axes.some((entry) => entry.id === free)) id = free;
            }
            axis = {
                id,
                dimension,
                scale,
                ...(column.categories ? { categories: column.categories } : {}),
                measured: false,
                spanned: false,
                stacked: false,
            };
            axes.push(axis);
        }
        // an axis named by two series is one axis: the same dimension, scale and categories
        if (
            axis.dimension !== dimension ||
            axis.scale !== scale ||
            axis.categories !== column.categories
        ) {
            return undefined;
        }
        axisByKey.set(key, axis);
        return axis;
    };

    (Array.isArray(spec?.series) ? spec.series : []).forEach(
        (entry: SeriesSpec, index: number) => {
            const path = `/series/${index}`;
            const before = issues.length;
            if (!KINDS.has(entry?.kind)) {
                issues.push({
                    path: `${path}/kind`,
                    message: "must be line, area, bar or scatter",
                });
                return;
            }
            const x = table.columns[entry.x];
            const y = table.columns[entry.y];
            if (!x) {
                issues.push({
                    path: `${path}/x`,
                    message: `names no field ("${entry.x}")`,
                });
            }
            if (!y) {
                issues.push({
                    path: `${path}/y`,
                    message: `names no field ("${entry.y}")`,
                });
            }
            const base =
                entry.base !== undefined
                    ? table.columns[entry.base]
                    : undefined;
            if (entry.base !== undefined) {
                if (!base) {
                    issues.push({
                        path: `${path}/base`,
                        message: `names no field ("${entry.base}")`,
                    });
                } else if (
                    entry.kind !== "bar" &&
                    entry.kind !== "area" &&
                    entry.kind !== "rule"
                ) {
                    issues.push({
                        path: `${path}/base`,
                        message: "is read by bars, areas and rules only",
                    });
                }
            }
            const size =
                entry.size !== undefined
                    ? table.columns[entry.size]
                    : undefined;
            if (entry.size !== undefined) {
                if (!size) {
                    issues.push({
                        path: `${path}/size`,
                        message: `names no field ("${entry.size}")`,
                    });
                } else if (entry.kind !== "scatter") {
                    issues.push({
                        path: `${path}/size`,
                        message: "is read by scatters only",
                    });
                } else if (size.type !== "number") {
                    issues.push({
                        path: `${path}/size`,
                        message: `must hold numbers, not ${size.type}`,
                    });
                }
            }
            if (
                !x ||
                !y ||
                (entry.base !== undefined && !base) ||
                (entry.size !== undefined && !size)
            )
                return;
            let horizontal = false;
            if (entry.kind === "bar") {
                if ((x.type === "category") === (y.type === "category")) {
                    issues.push({
                        path,
                        message:
                            "a bar series takes one category field (strings) and one value field",
                    });
                    return;
                }
                horizontal = y.type === "category";
                const band = horizontal ? y : x;
                // a bar is its row: row i is category i
                if (band.categories?.length !== table.length) {
                    issues.push({
                        path: `${path}/${horizontal ? "y" : "x"}`,
                        message:
                            "a bar series takes one row per category, each with its category",
                    });
                }
            } else if (entry.kind === "rule") {
                // a rule stands on its category or its x, and measures the other field: sideways
                // from a category on y (as a bar); its rows come in any order
                if (x.type === "category" && y.type === "category") {
                    issues.push({
                        path,
                        message:
                            "a rule series measures one value field (numbers or dates)",
                    });
                    return;
                }
                horizontal = y.type === "category";
                if (entry.stack !== undefined && entry.stack !== false) {
                    issues.push({
                        path: `${path}/stack`,
                        message: "is not taken by a rule series",
                    });
                }
            } else if (
                (entry.kind === "line" || entry.kind === "area") &&
                entry.orientation === "horizontal"
            ) {
                // a horizontal line or area (explicit only) runs along y and measures on x: its
                // x is never a category, and its rows come in the order of y
                horizontal = true;
                if (x.type === "category") {
                    issues.push({
                        path: `${path}/x`,
                        message: `a horizontal ${entry.kind} measures numbers or dates on x, not strings`,
                    });
                }
                const row = firstDescent(y.values);
                if (row >= 0) {
                    issues.push({
                        path: `${path}/y`,
                        message: `is not ascending at row ${row} (a horizontal ${entry.kind} takes rows in the order of y)`,
                    });
                }
                if (entry.stack !== undefined && entry.stack !== false) {
                    issues.push({
                        path: `${path}/stack`,
                        message: `is not taken by a horizontal ${entry.kind} series`,
                    });
                }
            } else {
                // a point on a category axis is in the middle of its category's band; a line or
                // an area runs along x and measures on y, so its y is never a category
                if (entry.kind !== "scatter" && y.type === "category") {
                    issues.push({
                        path: `${path}/y`,
                        message: `${seriesNoun(entry.kind)} measures numbers or dates on y, not strings`,
                    });
                }
                // (categories are numbered in order of first appearance: one that comes back
                // after another is a descent)
                if (entry.kind !== "scatter") {
                    const row = firstDescent(x.values);
                    if (row >= 0) {
                        issues.push({
                            path: `${path}/x`,
                            message: `is not ascending at row ${row} (${seriesNoun(entry.kind)} takes rows in the order of x)`,
                        });
                    }
                }
            }
            // a base is on the axis the series measures: of the type of its values
            const measured = horizontal ? x : y;
            if (base && base.type !== measured.type) {
                issues.push({
                    path: `${path}/base`,
                    message: `must hold values of its measured field's type (${measured.type}), not ${base.type}`,
                });
            }
            if (issues.length > before) return;
            const measuredField = horizontal ? entry.x : entry.y;
            let id = entry.id;
            if (id === undefined) {
                const taken = (ids.get(measuredField) ?? 0) + 1;
                ids.set(measuredField, taken);
                id = taken === 1 ? measuredField : `${measuredField}-${taken}`;
            }
            if (series.some((other) => other.id === id)) {
                issues.push({
                    path: `${path}/id`,
                    message: `duplicates the series id "${id}"`,
                });
                return;
            }
            const xAxis = axisFor("x", x, entry.x, entry.xAxisId);
            const yAxis = axisFor("y", y, entry.y, entry.yAxisId);
            for (const [name, axis] of [
                ["xAxisId", xAxis],
                ["yAxisId", yAxis],
            ] as const) {
                if (!axis) {
                    issues.push({
                        path: `${path}/${name}`,
                        message: `names an axis ("${entry[name]}") of another dimension, scale or category field`,
                    });
                }
            }
            if (!xAxis || !yAxis) return;
            const value = horizontal ? xAxis : yAxis;
            value.measured = true;
            if (entry.kind === "scatter") xAxis.measured = true;
            if (entry.kind === "line" || entry.kind === "area") {
                (horizontal ? yAxis : xAxis).spanned = true;
            }
            const stack =
                entry.stack === true ? "stack" : entry.stack || undefined;
            const piles = entry.kind !== "scatter" && entry.kind !== "rule";
            if (stack !== undefined && piles) {
                value.stacked = true;
            }
            series.push({
                spec: entry,
                id,
                x,
                y,
                base,
                size,
                xAxisId: xAxis.id,
                yAxisId: yAxis.id,
                horizontal,
                stack: piles ? stack : undefined,
            });
        },
    );
    if (!Array.isArray(spec?.series)) {
        issues.push({ path: "/series", message: "must be an array" });
    }
    return { issues, series, axes };
}
