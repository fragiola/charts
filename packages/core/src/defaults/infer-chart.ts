// Great defaults: the document of a chart inferred from its data. The result is a normal,
// explicit document (the model's truth, what an app saves): nothing is inferred again when it
// loads. Written from the behaviour of Observable Plot's defaults (read only, nothing copied):
// a scale from the type of the values, zero in the domain of what is measured from it.
import { createChartData } from "../data/create-chart-data.ts";
import type { DataTable } from "../data/create-data-table.ts";
import { dataExtentOf } from "../data/data-extent-of.ts";
import type { ChartDocument } from "../model/chart-types.ts";
import { loadDocument } from "../model/load-document.ts";
import {
    ChartValidationError,
    validateChart,
} from "../model/validate-chart.ts";
import type { ChartSpec } from "./chart-spec.ts";
import { fillChartData } from "./fill-chart-data.ts";
import { planChart } from "./plan-chart.ts";

type Mutable<T> = { -readonly [K in keyof T]: T[K] };
type DocumentAxis = Mutable<ChartDocument["axes"][number]>;
type DocumentSeries = Mutable<ChartDocument["series"][number]>;

/**
 * The document of a chart from a spec (its series: a kind and two fields each) and the table
 * they read. Inferred, and written explicitly:
 *
 * - **scales** from each field's type: dates on a time axis, strings on a band axis (with its
 *   categories), numbers on a linear one; series share an axis per dimension and scale (`"x"`,
 *   `"y"`, then `"x-2"`, ...), a band axis belongs to one category field, and a series that
 *   names an axis (`yAxisId`) gets that one: a second value axis;
 * - **domains** from the values (`extent`; left to the data store with `extents: "data"`): on a
 *   value axis a bar and an area are measured from zero and a stack starts at zero whatever the
 *   kinds of its series, while a line and a scatter outside a stack keep the data's own ends,
 *   a rule reaches zero too, and a bar, an area or a rule with a `base` field spans its bases
 *   and its values; a log axis has no zero, so nothing reaches it there; a single value or no value gets a
 *   domain around it;
 * - **`nice`** on every linear axis something is measured on (not on the axis a line runs along);
 * - a bar's or a rule's **orientation** from where its category field is, a stack's offset and
 *   order;
 * - series **ids** from the field each measures.
 *
 * Ticks are not in the document: their density follows the plot's pixels (an axis' `tickCount`
 * sets it), and a time axis' interval the span shown. Colours are not either: a series takes
 * the tokens of its index (`--charts-series-<n>-color`, `data-series-index`).
 *
 * Throws a `ChartValidationError` for a spec the table cannot draw (`validateChartSpec` returns
 * the issues instead).
 */
export function inferChart(spec: ChartSpec, table: DataTable): ChartDocument {
    const plan = planChart(spec, table);
    if (plan.issues.length > 0) throw new ChartValidationError(plan.issues);
    const axes = plan.axes.map((axis): DocumentAxis => {
        const value = axis.scale === "linear" && axis.measured;
        return {
            id: axis.id,
            dimension: axis.dimension,
            scale: axis.scale,
            ...(axis.categories ? { categories: [...axis.categories] } : {}),
            ...(value && !axis.spanned ? { nice: true } : {}),
            ...(axis.stacked
                ? { stackOffset: "diverging", stackOrder: "series" }
                : {}),
            ...(axis.id === "x" ? spec.x : axis.id === "y" ? spec.y : {}),
            ...spec.axes?.[axis.id],
        };
    });
    const series = plan.series.map(
        (entry): DocumentSeries => ({
            id: entry.id,
            kind: entry.spec.kind,
            xAxisId: entry.xAxisId,
            yAxisId: entry.yAxisId,
            hidden: entry.spec.hidden ?? false,
            ...(entry.stack !== undefined ? { stack: entry.stack } : {}),
            ...(entry.spec.curve !== undefined
                ? { curve: entry.spec.curve }
                : {}),
            ...(entry.spec.connectGaps !== undefined
                ? { connectGaps: entry.spec.connectGaps }
                : {}),
            ...(entry.spec.sizeRange !== undefined
                ? { sizeRange: entry.spec.sizeRange }
                : {}),
            ...(entry.spec.kind === "bar" || entry.spec.kind === "rule"
                ? { orientation: entry.horizontal ? "horizontal" : "vertical" }
                : entry.horizontal
                  ? { orientation: "horizontal" }
                  : {}),
        }),
    );
    const chart: ChartDocument = {
        version: 1,
        ...(spec.timeZone !== undefined ? { timeZone: spec.timeZone } : {}),
        axes,
        series,
    };
    const issues = validateChart(chart);
    if (issues.length > 0) throw new ChartValidationError(issues);
    if (spec.extents !== "data") {
        // the store's own extents and rules (zero for bars, areas and stacks on a linear axis;
        // a domain around a single value), read once from a store of the table's columns (no copy)
        const data = createChartData();
        fillChartData(data, spec, table);
        const state = loadDocument(chart, () => "");
        const extentOf = dataExtentOf(data);
        for (const axis of axes) {
            if (axis.scale === "band" || axis.extent) continue;
            const extent = extentOf(axis.id as string, state);
            if (extent) axis.extent = [extent[0], extent[1]];
        }
    }
    return chart;
}
