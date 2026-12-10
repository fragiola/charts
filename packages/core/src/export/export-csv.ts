// A chart's data as CSV (RFC 4180): the rows of its data table (`chartDataTable`, the same join,
// columns and default order every adapter's `Chart.DataTable` shows: each series' values, then
// the fields it shows), one line per row. Numbers are written as they are, a time as ISO 8601 in
// its axis' zone, a band axis' value as its category. Headers are ids unless the app names them:
// no word is the library's.
import type { ChartData } from "../data/create-chart-data.ts";
import type { AxisDescriptor, ChartTypes } from "../model/chart-types.ts";
import type { ChartModel } from "../model/create-chart-model.ts";
import { chartDataTable } from "../table/chart-data-table.ts";
import { offsetMilliseconds } from "../time-zone/offset-milliseconds.ts";
import { resolveTimeZone } from "../time-zone/resolve-time-zone.ts";

/** A column of the CSV: the x column (no `seriesId`), a series' values, or one of its fields. */
export interface CsvColumn<T extends ChartTypes = ChartTypes> {
    /** the series of the column; undefined: the x column (the value the series are joined on) */
    readonly seriesId: T["seriesId"] | undefined;
    /** the series' field the column holds (`"base"`, `"size"`); undefined: its values */
    readonly field: string | undefined;
    /** the axis its values are on */
    readonly axisId: T["axisId"] | undefined;
}

export interface ExportCsvOptions<T extends ChartTypes = ChartTypes> {
    /** the series, in order (default: the document's) */
    readonly seriesIds?: readonly T["seriesId"][];
    /**
     * a column's header; default its ids: the x column's axis id, a series' id, and
     * `<seriesId>.<field>` for a field's column
     */
    readonly header?: (column: CsvColumn<T>) => string;
    /**
     * a cell's text; default: a number as it is (`String`), a time as ISO 8601 with its axis
     * zone's offset, a band axis' value as its category, and nothing for a missing value
     */
    readonly value?: (
        value: number,
        column: CsvColumn<T>,
        written: string,
    ) => string;
}

const pad = (value: number, length = 2) => String(value).padStart(length, "0");

/**
 * An instant as ISO 8601 in a zone: its wall clock and the zone's offset there
 * (`2025-01-06T00:00:00+01:00`; milliseconds only when it has some).
 */
function isoInZone(at: number, timeZone: string): string {
    const offset = offsetMilliseconds(resolveTimeZone(timeZone), at);
    const wall = new Date(at + offset);
    const ms = wall.getUTCMilliseconds();
    const minutes = Math.round(Math.abs(offset) / 60_000);
    const date = `${pad(wall.getUTCFullYear(), 4)}-${pad(wall.getUTCMonth() + 1)}-${pad(wall.getUTCDate())}`;
    const time = `${pad(wall.getUTCHours())}:${pad(wall.getUTCMinutes())}:${pad(wall.getUTCSeconds())}`;
    const zone = `${offset < 0 ? "-" : "+"}${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
    return `${date}T${time}${ms ? `.${pad(ms, 3)}` : ""}${zone}`;
}

/** A field as RFC 4180 writes it: quoted, its quotes doubled, when it holds a comma, a quote or a line break. */
const quoted = (text: string) =>
    /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;

/**
 * The chart's data as CSV text: a header line, then one line per row of its data table (the x
 * column, then each series' values and the fields it shows), lines ended by CRLF.
 *
 * ```ts
 * import { exportCsv } from "@fragiola/charts/export";
 *
 * const csv = exportCsv(model, data);
 * ```
 */
export function exportCsv<T extends ChartTypes>(
    model: ChartModel<T>,
    data: ChartData<T>,
    options: ExportCsvOptions<T> = {},
): string {
    const state = model.get("chart-state");
    const axes = state.axes as readonly AxisDescriptor[];
    const columns = chartDataTable.columns(
        options.seriesIds,
        state.series,
        state.axes,
        data,
    );
    const joined = chartDataTable
        .joiner()
        .join(data as ChartData, columns as never);
    const { sort, column } = chartDataTable.sort(
        undefined,
        columns,
        state.axes,
    );
    const order = chartDataTable.order(joined, sort as never, column);
    const chartZone = model.get("time-zone");
    const first = columns[0];

    const csvColumns: CsvColumn<T>[] = [
        {
            seriesId: undefined,
            field: undefined,
            axisId: first?.alongAxisId,
        },
        ...columns.map((entry) => ({
            seriesId: entry.seriesId,
            field: entry.field,
            axisId: entry.valueAxisId,
        })),
    ];
    // how each column writes a value: by its axis' scale
    const writers = csvColumns.map((entry): ((value: number) => string) => {
        const axis = axes.find((each) => each.id === entry.axisId);
        if (axis?.scale === "time") {
            const zone = axis.timeZone ?? chartZone;
            return (value) => isoInZone(value, zone);
        }
        const categories = axis?.scale === "band" ? axis.categories : undefined;
        if (categories) {
            return (value) => categories[value] ?? String(value);
        }
        return String;
    });
    // a bar is joined on its points' indexes: off a band axis, its x column writes its value
    const keyOf = (key: number): number => {
        if (!first?.byIndex) return key;
        const axis = axes.find((each) => each.id === first.alongAxisId);
        if (axis?.scale === "band") return key;
        const stored = data.get(first.seriesId);
        return (
            (first.values === "x" ? stored?.y : stored?.x)?.[key] ?? Number.NaN
        );
    };
    const header =
        options.header ??
        ((entry: CsvColumn<T>) =>
            entry.seriesId === undefined
                ? (entry.axisId ?? "")
                : entry.field === undefined
                  ? entry.seriesId
                  : `${entry.seriesId}.${entry.field}`);
    const cell = (value: number, at: number): string => {
        const entry = csvColumns[at] as CsvColumn<T>;
        const written = Number.isNaN(value)
            ? ""
            : (writers[at] as (value: number) => string)(value);
        return quoted(
            options.value ? options.value(value, entry, written) : written,
        );
    };

    const lines = [csvColumns.map((entry) => quoted(header(entry))).join(",")];
    for (let position = 0; position < joined.join.rowCount; position++) {
        const row = chartDataTable.row(joined, order, position, columns);
        lines.push(
            [
                cell(keyOf(row.key), 0),
                ...row.cells.map((each, at) => cell(each.value, at + 1)),
            ].join(","),
        );
    }
    return `${lines.join("\r\n")}\r\n`;
}
