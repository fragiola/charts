// Rows and columns in: an app's records (an array of objects, or named columns) copied once into
// typed columns the store and the inference read. A column's type comes from its first defined
// value: a `Date` is a time (epoch milliseconds), a string a category (its index among the
// column's categories, in order of first appearance), a number a number.
import type { ValidationIssue } from "../schema/json-schema.ts";

/** What a column holds: numbers, instants (epoch ms) or indexes into its categories. */
export type ColumnType = "number" | "time" | "category";

/** One value of a row. */
export type Cell = number | string | Date | null | undefined;

/** A typed column: `values[i]` is row `i`'s value, `NaN` where the row has none. */
export interface DataColumn {
    readonly type: ColumnType;
    readonly values: Float64Array;
    /** a category column's categories: `values[i]` is an index into them */
    readonly categories?: readonly string[];
}

/** Rows as typed columns, by field name. */
export interface DataTable {
    /** the number of rows */
    readonly length: number;
    readonly columns: { readonly [field: string]: DataColumn };
    /**
     * the values left out as gaps because they are not of their column's type (the first of each
     * column, at `/<field>/<row>`); empty when every value fits
     */
    readonly issues: readonly ValidationIssue[];
}

/** A field of a row: the name of one of its properties, or a function of the row. */
export type FieldAccessor<Row> =
    | (keyof Row & string)
    | ((row: Row, index: number) => Cell);

export interface DataTableOptions<Row = never> {
    /**
     * the columns to make from rows, by name; default: one per property of the first row, under
     * its name
     */
    readonly fields?: { readonly [name: string]: FieldAccessor<Row> };
    /**
     * a column's type, instead of the one its first value gives: `"time"` reads numbers as epoch
     * milliseconds and strings as ISO 8601 dates, `"category"` reads numbers and dates as
     * labels, `"number"` reads numeric strings
     */
    readonly types?: { readonly [field: string]: ColumnType };
}

const TYPE_OF = {
    number: "a number",
    time: "a date",
    category: "a string",
} as const;

function isGap(value: unknown): boolean {
    return (
        value === null ||
        value === undefined ||
        (typeof value === "number" && Number.isNaN(value)) ||
        // a date that is no instant, as a number that is none
        (value instanceof Date && Number.isNaN(value.getTime()))
    );
}

function typeOf(value: unknown): ColumnType | undefined {
    if (typeof value === "number") return "number";
    if (typeof value === "string") return "category";
    if (value instanceof Date) return "time";
    return undefined;
}

/** A value read as a column type other than its own (a forced type); `undefined`: it cannot be. */
function coerce(value: unknown, type: ColumnType): number | string | undefined {
    const own = typeOf(value);
    if (own === undefined) return undefined;
    if (type === "category") {
        return value instanceof Date ? value.toISOString() : String(value);
    }
    if (own === "number") return value as number;
    if (own === "time") return (value as Date).getTime();
    const text = (value as string).trim();
    const parsed = type === "time" ? Date.parse(text) : Number(text);
    return text === "" || Number.isNaN(parsed) ? undefined : parsed;
}

function buildColumn(
    name: string,
    length: number,
    read: (index: number) => unknown,
    forced: ColumnType | undefined,
    issues: ValidationIssue[],
): DataColumn {
    let type = forced;
    for (let i = 0; type === undefined && i < length; i++) {
        const value = read(i);
        if (!isGap(value)) type = typeOf(value) ?? "number";
    }
    // a column with no value at all (no rows, every value missing) is a column of numbers
    type ??= "number";
    const values = new Float64Array(length);
    const categories: string[] = [];
    const indexes = new Map<string, number>();
    let reported = false;
    for (let i = 0; i < length; i++) {
        const value = read(i);
        if (isGap(value)) {
            values[i] = Number.NaN;
            continue;
        }
        const own = typeOf(value);
        const fits = forced === undefined ? own === type : own !== undefined;
        const taken = fits ? coerce(value, type) : undefined;
        if (taken === undefined) {
            values[i] = Number.NaN;
            if (!reported) {
                reported = true;
                issues.push({
                    path: `/${name}/${i}`,
                    message: `is not ${TYPE_OF[type]}: left out as a gap`,
                });
            }
        } else if (typeof taken === "string") {
            let index = indexes.get(taken);
            if (index === undefined) {
                index = categories.length;
                categories.push(taken);
                indexes.set(taken, index);
            }
            values[i] = index;
        } else {
            values[i] = taken;
        }
    }
    return Object.freeze({
        type,
        values,
        ...(type === "category"
            ? { categories: Object.freeze(categories) }
            : {}),
    });
}

/**
 * Rows of objects as typed columns, copied once: a column per property of the first row, or per
 * entry of `fields` (a property name or a function of the row).
 */
export function createDataTable<Row extends object>(
    rows: readonly Row[],
    options?: DataTableOptions<Row>,
): DataTable;
/**
 * Named columns as a table. A `Float64Array` is kept as it is (no copy) as a column of numbers,
 * or of instants when `types` says `"time"`; any other array is copied once.
 */
export function createDataTable(
    columns: { readonly [field: string]: ArrayLike<Cell> },
    options?: Pick<DataTableOptions, "types">,
): DataTable;
export function createDataTable(
    input: readonly object[] | { readonly [field: string]: ArrayLike<Cell> },
    options: DataTableOptions<never> = {},
): DataTable {
    const issues: ValidationIssue[] = [];
    const columns: Record<string, DataColumn> = {};
    let length = 0;
    if (Array.isArray(input)) {
        const rows = input as readonly Record<string, unknown>[];
        length = rows.length;
        const fields: { readonly [name: string]: unknown } =
            options.fields ??
            Object.fromEntries(
                Object.keys(rows[0] ?? {}).map((name) => [name, name]),
            );
        for (const [name, accessor] of Object.entries(fields)) {
            const read =
                typeof accessor === "function"
                    ? (index: number) =>
                          (accessor as (row: unknown, index: number) => Cell)(
                              rows[index],
                              index,
                          )
                    : (index: number) => rows[index]?.[accessor as string];
            columns[name] = buildColumn(
                name,
                length,
                read,
                options.types?.[name],
                issues,
            );
        }
    } else {
        const entries = Object.entries(
            input as { readonly [field: string]: ArrayLike<Cell> },
        );
        // columns of different lengths: the table is as long as its longest, the others end in gaps
        for (const [, values] of entries) {
            length = Math.max(length, values.length);
        }
        for (const [name, values] of entries) {
            const forced = options.types?.[name];
            columns[name] =
                values instanceof Float64Array &&
                values.length === length &&
                forced !== "category"
                    ? Object.freeze({ type: forced ?? "number", values })
                    : buildColumn(
                          name,
                          length,
                          (index) => values[index],
                          forced,
                          issues,
                      );
        }
    }
    return Object.freeze({
        length,
        columns: Object.freeze(columns),
        issues: Object.freeze(issues),
    });
}
