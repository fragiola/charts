// The inference's one reading of a spec over a table: which column each series reads, which
// axes they share, and what is wrong. `inferChart` writes the document from it,
// `fillChartData` the store, `validateChartSpec` returns its issues.
import type { DataColumn, DataTable } from "../data/create-data-table.ts";
import type { ScaleKind } from "../model/chart-types.ts";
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
    readonly xAxisId: string;
    readonly yAxisId: string;
    readonly horizontal: boolean;
    readonly stack: string | undefined;
}

export interface ChartPlan {
    readonly issues: ValidationIssue[];
    /** the series with no issue, in the spec's order */
    readonly series: PlannedSeries[];
    readonly axes: PlannedAxis[];
}

const KINDS = new Set(["line", "area", "bar", "scatter"]);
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

    const axisFor = (
        dimension: "x" | "y",
        column: DataColumn,
        field: string,
    ): PlannedAxis => {
        const scale = SCALE_OF[column.type];
        // a band axis is one category field's; the other scales are shared by every field
        const key = `${dimension}:${scale}:${scale === "band" ? field : ""}`;
        let axis = axisByKey.get(key);
        if (!axis) {
            const count =
                axes.filter((entry) => entry.dimension === dimension).length +
                1;
            axis = {
                id: count === 1 ? dimension : `${dimension}-${count}`,
                dimension,
                scale,
                ...(column.categories ? { categories: column.categories } : {}),
                measured: false,
                spanned: false,
                stacked: false,
            };
            axisByKey.set(key, axis);
            axes.push(axis);
        }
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
            if (!x || !y) return;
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
            } else {
                for (const [name, column] of [
                    ["x", x],
                    ["y", y],
                ] as const) {
                    if (column.type === "category") {
                        issues.push({
                            path: `${path}/${name}`,
                            message: `a ${entry.kind} series takes numbers or dates, not strings`,
                        });
                    }
                }
                if (entry.kind !== "scatter" && x.type !== "category") {
                    const row = firstDescent(x.values);
                    if (row >= 0) {
                        issues.push({
                            path: `${path}/x`,
                            message: `is not ascending at row ${row} (a ${entry.kind} series takes rows in the order of x)`,
                        });
                    }
                }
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
            const xAxis = axisFor("x", x, entry.x);
            const yAxis = axisFor("y", y, entry.y);
            const value = horizontal ? xAxis : yAxis;
            value.measured = true;
            if (entry.kind === "scatter") xAxis.measured = true;
            if (entry.kind === "line" || entry.kind === "area") {
                xAxis.spanned = true;
            }
            const stack =
                entry.stack === true ? "stack" : entry.stack || undefined;
            if (stack !== undefined && entry.kind !== "scatter") {
                value.stacked = true;
            }
            series.push({
                spec: entry,
                id,
                x,
                y,
                xAxisId: xAxis.id,
                yAxisId: yAxis.id,
                horizontal,
                stack: entry.kind === "scatter" ? undefined : stack,
            });
        },
    );
    if (!Array.isArray(spec?.series)) {
        issues.push({ path: "/series", message: "must be an array" });
    }
    return { issues, series, axes };
}
