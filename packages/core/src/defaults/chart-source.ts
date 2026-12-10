// What a root (`Chart.Root` in every adapter) draws from the app's rows: the document and the
// store inferred from a table, held across renders and made again only for another content. From
// packages/react/src/utils/chart-source.ts, moved here so every adapter shares the rule
// (Epic #43): nothing here is a second chart, the result is what an app would pass as `document`
// and `data`.
import { type ChartData, createChartData } from "../data/create-chart-data.ts";
import type { DataTable } from "../data/create-data-table.ts";
import type { ChartDocument } from "../model/chart-types.ts";
import type { ChartModel } from "../model/create-chart-model.ts";
import type { ValidationIssue } from "../schema/json-schema.ts";
import type { AxisSpec, ChartSpec, SeriesSpec } from "./chart-spec.ts";
import { fillChartData } from "./fill-chart-data.ts";
import { inferChart } from "./infer-chart.ts";
import { validateChartSpec } from "./validate-chart-spec.ts";

/** What the root was given to infer a chart from. */
export interface ChartSourceInput {
    readonly table: DataTable;
    readonly series: readonly SeriesSpec[] | undefined;
    readonly axes: { readonly [axisId: string]: AxisSpec } | undefined;
    readonly timeZone: string | undefined;
    readonly extents: "fixed" | "data" | undefined;
}

/** A chart inferred from a table: its document, and the store its series are in. */
export interface ChartSource {
    readonly table: DataTable;
    readonly spec: ChartSpec;
    readonly specJson: string;
    readonly document: ChartDocument;
    /** the document's series, as text: the same text is the same chart with other values */
    readonly seriesJson: string;
    readonly data: ChartData;
    /** why the table cannot draw the series (the document is then empty) */
    readonly issues: readonly ValidationIssue[];
    /** the store holds this table's values (false: `chartSource.commit` fills it) */
    filled: boolean;
}

const EMPTY: ChartDocument = { version: 1, axes: [], series: [] };
const NO_ISSUES: readonly ValidationIssue[] = Object.freeze([]);
/** What places an axis: `axis.set` never takes them away. */
const PLACES: readonly string[] = ["id", "dimension", "scale"];

/** Whether two tables hold the same columns, value by value. */
function sameTable(a: DataTable, b: DataTable): boolean {
    if (a === b) return true;
    if (a.length !== b.length) return false;
    const names = Object.keys(a.columns);
    if (names.length !== Object.keys(b.columns).length) return false;
    for (const name of names) {
        const one = a.columns[name];
        const other = b.columns[name];
        if (!one || !other || one.type !== other.type) return false;
        if ((one.categories?.length ?? -1) !== (other.categories?.length ?? -1))
            return false;
        if (one.categories?.some((entry, i) => entry !== other.categories?.[i]))
            return false;
        if (one.values === other.values) continue;
        for (let i = 0; i < a.length; i++) {
            if (!Object.is(one.values[i], other.values[i])) return false;
        }
    }
    return true;
}

/** The few-lines path of a root: a source per input, and how a chart takes a new one. */
export const chartSource = {
    /**
     * The source of an input, from the last one: the same object while the table holds the same
     * values and the spec says the same (an inline `rows` or `series` literal on a re-render
     * changes nothing); the same store with a new document while only values changed (the chart
     * is updated in place by `commit`); a new store when the series themselves changed, or the
     * first time (a new chart, filled here: a store nothing else holds yet).
     */
    next(input: ChartSourceInput, last: ChartSource | undefined): ChartSource {
        const spec: ChartSpec = {
            series: input.series ?? [],
            ...(input.axes ? { axes: input.axes } : {}),
            ...(input.timeZone !== undefined
                ? { timeZone: input.timeZone }
                : {}),
            ...(input.extents ? { extents: input.extents } : {}),
        };
        const specJson = JSON.stringify(spec);
        if (
            last &&
            last.specJson === specJson &&
            sameTable(last.table, input.table)
        ) {
            return last;
        }
        // no rows yet is a chart with no data, not a mistake
        const found =
            input.table.length === 0
                ? NO_ISSUES
                : validateChartSpec(spec, input.table);
        // the same issues as the last ones are the last ones: nothing to report again
        const issues =
            last && JSON.stringify(last.issues) === JSON.stringify(found)
                ? last.issues
                : found;
        const drawn = input.table.length > 0 && issues.length === 0;
        const inferred = drawn ? inferChart(spec, input.table) : EMPTY;
        const seriesJson = JSON.stringify(inferred.series);
        if (last && last.seriesJson === seriesJson) {
            return {
                table: input.table,
                spec,
                specJson,
                document: inferred,
                seriesJson,
                data: last.data,
                issues,
                filled: false,
            };
        }
        const data = createChartData();
        if (drawn) fillChartData(data, spec, input.table);
        return {
            table: input.table,
            spec,
            specJson,
            document: inferred,
            seriesJson,
            data,
            issues,
            filled: true,
        };
    },

    /**
     * Brings a chart to a source that kept its store: the store takes the table's values, and
     * each axis that changed (its extent, its categories) is set by a command, so the zoom, the
     * hidden series and the selection stay the user's.
     */
    commit(source: ChartSource, model: ChartModel): void {
        if (source.filled) return;
        source.filled = true;
        fillChartData(source.data, source.spec, source.table);
        const current = model.get("chart-state").axes;
        for (const axis of source.document.axes) {
            const now = current.find((entry) => entry.id === axis.id);
            if (!now || axis.id === undefined) continue;
            const patch: { [key: string]: unknown } = { ...axis };
            delete patch.id;
            delete patch.dimension;
            // what the last document set and this one does not (an extent, a key the `axes`
            // prop gives no more) goes back to its default
            for (const key of Object.keys(now)) {
                if (!(key in axis) && !PLACES.includes(key)) patch[key] = null;
            }
            model.run("axis.set", { axisId: axis.id, ...patch } as never);
        }
        // a zoom the new extent no longer holds is brought back into it (the command's own
        // rule: shifted in, or reset when it spans it all); one still inside is not touched
        for (const [axisId, domain] of Object.entries(model.get("viewport"))) {
            const axis = source.document.axes.find(
                (entry) => entry.id === axisId,
            );
            const whole =
                axis?.scale === "band"
                    ? [0, Math.max(1, axis.categories?.length ?? 0)]
                    : axis?.extent;
            if (
                whole &&
                (domain[0] < (whole[0] as number) ||
                    domain[1] > (whole[1] as number))
            ) {
                model.run("viewport.zoom", { axisId, domain });
            }
        }
    },
};
