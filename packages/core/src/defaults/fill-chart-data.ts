import type { CommandResult } from "../commands/command-types.ts";
import { BASE_FIELD } from "../data/base-column.ts";
import type { ChartData } from "../data/create-chart-data.ts";
import type { DataTable } from "../data/create-data-table.ts";
import { SIZE_FIELD } from "../data/size-column.ts";
import type { ChartSpec } from "./chart-spec.ts";
import { planChart } from "./plan-chart.ts";

/**
 * Stores each series of a spec from the table's columns, under the ids `inferChart` gives them.
 * The columns are stored as they are (no copy): series that read the same field share its
 * array. A series the spec gets wrong (`validateChartSpec`) is left out and the first issue is
 * returned, never thrown.
 */
export function fillChartData(
    data: ChartData,
    spec: ChartSpec,
    table: DataTable,
): CommandResult<{ readonly seriesIds: readonly string[] }> {
    const plan = planChart(spec, table);
    for (const series of plan.series) {
        const result = data.set(
            series.id,
            {
                x: series.x.values,
                y: series.y.values,
                ...(series.base || series.size
                    ? {
                          fields: {
                              ...(series.base
                                  ? { [BASE_FIELD]: series.base.values }
                                  : {}),
                              ...(series.size
                                  ? { [SIZE_FIELD]: series.size.values }
                                  : {}),
                          },
                      }
                    : {}),
            },
            // a scatter's and a rule's x is in any order, and a horizontal bar's x is its values;
            // a horizontal line's or area's rows are in the order of y
            {
                sorted:
                    (series.spec.kind === "line" ||
                        series.spec.kind === "area") &&
                    series.horizontal
                        ? "y"
                        : series.spec.kind !== "scatter" &&
                          series.spec.kind !== "rule" &&
                          !series.horizontal,
            },
        );
        if (!result.ok) return result;
    }
    const [issue] = plan.issues;
    if (issue) {
        return {
            ok: false,
            error: {
                code: "invalid_payload",
                message: `${issue.path} ${issue.message}`,
                path: issue.path,
                issues: plan.issues,
            },
        };
    }
    return { ok: true, value: { seriesIds: plan.series.map(({ id }) => id) } };
}
