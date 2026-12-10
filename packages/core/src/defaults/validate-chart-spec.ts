import type { DataTable } from "../data/create-data-table.ts";
import type { ValidationIssue } from "../schema/json-schema.ts";
import type { ChartSpec } from "./chart-spec.ts";
import { planChart } from "./plan-chart.ts";

/**
 * Every issue of a spec over a table: a field the table does not have, a bar series without
 * exactly one category field or with a category on two rows, a rule with two category fields or
 * a stack, a line or an area that measures
 * strings on y (a scatter takes a category field on either axis: a point sits in the middle of
 * its band), a line or an area whose x is not ascending, a series id used twice, a named axis of
 * another dimension, scale or category field, a `base` field that is missing, read by a line or a
 * scatter, or of another type than the values it starts, a `size` field that is missing, read by
 * another kind than a scatter, or not numbers. Empty: `inferChart` takes it. Never throws.
 */
export function validateChartSpec(
    spec: ChartSpec,
    table: DataTable,
): ValidationIssue[] {
    return planChart(spec, table).issues;
}
