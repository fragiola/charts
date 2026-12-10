// The data store: series values as typed arrays, by series id, outside the model (AGENTS.md
// rule 6, docs/decisions.md). Each series has a revision, the count of its changes; the engine
// recomputes a series' geometry only when its revision (or the view) changed.
//
// A stream grows a series by `append`, which costs in proportion to what was appended: the
// columns have spare capacity (doubled when it runs out), the extent grows with the new values,
// and a series with a `maxLength` drops its oldest points by moving where it starts, not its
// values. The extremes of a series that loses points (a dropped head, an updated last point)
// come from a sliding window (`extent-window.ts`), made on the first loss.
import type { CommandResult } from "../commands/command-types.ts";
import type { ChartTypes } from "../model/chart-types.ts";
import type { Range } from "../scale/range.ts";
import { createExtentWindow, type ExtentWindow } from "./extent-window.ts";
import { type ColumnInput, floatColumn } from "./float-column.ts";
import type { SeriesData } from "./series-data.ts";
import { streamWork } from "./stream-work.ts";

/**
 * A series' values as `set` and `append` take them: `Float64Array`s are stored as they are by
 * `set` (no copy); other typed arrays and plain arrays of numbers and `Date`s are copied once
 * into `Float64Array`s (a `Date` as its epoch milliseconds, `null` and `undefined` as gaps).
 * Rows of objects and strings go through `createDataTable`.
 */
export interface SeriesInput {
    readonly x: ColumnInput;
    readonly y: ColumnInput;
    readonly fields?: { readonly [name: string]: ColumnInput };
}

/** One point's values, as `update` takes them: what is absent stays as it is. */
export interface PointInput {
    readonly x?: number | Date;
    /** `null`: a gap */
    readonly y?: number | null;
    readonly fields?: { readonly [name: string]: number | null };
}

/** A series as stored: its arrays, revision and extents (kept current by every change). */
export interface StoredSeries extends SeriesData {
    readonly length: number;
    /** the series' revision: how many times it changed (set, appended, updated, deleted) */
    readonly revision: number;
    /** x is ascending (required for lines and areas) */
    readonly sorted: boolean;
    /**
     * y is ascending (`sorted: "y"`: what a horizontal line or area, which runs along y,
     * requires); its x is then in any order (`sorted` is false). Absent: false
     */
    readonly sortedY?: boolean;
    /** the extents of x and y, gaps left out; undefined for a series with no finite value */
    readonly extent: { readonly x: Range; readonly y: Range } | undefined;
    /**
     * how many points left the head since the series was set (`maxLength`): point `index` is
     * the `first + index`-th point the series was given
     */
    readonly first: number;
    /**
     * the same object through `append` and `update`, a new one on every `set`: what an index
     * that extends itself for the appended points is kept by
     */
    readonly lineage: object;
}

export interface SetOptions {
    /**
     * `false` for a series whose x is not ascending (a scatter); `"y"` for one sorted along y
     * instead (a horizontal line or area: y ascending, x in any order, a missing x a gap);
     * default `true` (x ascending). Validated
     */
    readonly sorted?: boolean | "y";
    /**
     * the most points the series keeps: the oldest are dropped as newer ones are appended;
     * default: the store's, else no limit
     */
    readonly maxLength?: number;
}

export interface ChartDataOptions {
    /** the most points every series keeps, unless `set` says otherwise for one; default: no limit */
    readonly maxLength?: number;
}

/** What an `append` did. */
export interface AppendResult<T extends ChartTypes = ChartTypes> {
    readonly seriesId: T["seriesId"];
    readonly revision: number;
    /** the points appended */
    readonly appended: number;
    /** the points dropped from the head (`maxLength`): every index moved down by this many */
    readonly dropped: number;
    /** the series' length now */
    readonly length: number;
}

/** A change of the store, as its listeners get it. */
export interface DataChange {
    readonly kind: "set" | "append" | "update" | "delete";
    /** the points appended (0 for the other kinds) */
    readonly appended: number;
    /** the points dropped from the head: every index of the series moved down by this many */
    readonly dropped: number;
}

export interface ChartData<T extends ChartTypes = ChartTypes> {
    /** stores a series' values; refused (never thrown) when they are not valid */
    set(
        seriesId: T["seriesId"],
        values: SeriesInput,
        options?: SetOptions,
    ): CommandResult<{
        readonly seriesId: T["seriesId"];
        readonly revision: number;
    }>;
    /**
     * Adds points to the end of a series (a series not stored yet is created), at a cost in
     * proportion to the points appended. Refused, never thrown, and nothing is appended: values
     * that are not arrays of numbers or dates, columns of different lengths, other fields than
     * the series has (`invalid_payload`), or, for a sorted series, an x older than the one
     * before it (a series sorted along y: a lower y; `refused`, with the index in `path`).
     */
    append(
        seriesId: T["seriesId"],
        values: SeriesInput,
    ): CommandResult<AppendResult<T>>;
    /**
     * Replaces values of a series' last point (a bar still forming). Refused when the series
     * is empty or unknown (`not_found`), or when the x would be older than the point before (a
     * series sorted along y: its y lower, or missing).
     */
    update(
        seriesId: T["seriesId"],
        point: PointInput,
    ): CommandResult<{
        readonly seriesId: T["seriesId"];
        readonly revision: number;
    }>;
    get(seriesId: T["seriesId"]): StoredSeries | undefined;
    delete(seriesId: T["seriesId"]): boolean;
    /**
     * a series' revision, the count of its changes (0 while the store does not have it; a
     * series set again after `delete` goes on from its count); with no id, the store's own, the
     * count of every change
     */
    revision(seriesId?: T["seriesId"]): number;
    subscribe(
        listener: (seriesId: T["seriesId"], change: DataChange) => void,
    ): () => void;
}

type Failure = {
    readonly ok: false;
    readonly error: {
        readonly code: "invalid_payload" | "refused" | "not_found";
        readonly message: string;
        readonly path?: string;
    };
};

const fail = (
    code: "invalid_payload" | "refused" | "not_found",
    message: string,
    path?: string,
): Failure => ({
    ok: false,
    error: { code, message, ...(path !== undefined ? { path } : {}) },
});

interface Columns {
    readonly x: Float64Array;
    readonly y: Float64Array;
    readonly fields: Record<string, Float64Array>;
    readonly hasFields: boolean;
}

/** The input's columns as `Float64Array`s of one length, or why they are not. */
function readColumns(values: SeriesInput): Columns | Failure {
    const x = floatColumn(values.x);
    const y = floatColumn(values.y);
    if (!x || !y) {
        return fail(
            "invalid_payload",
            "x and y must be arrays of numbers or dates",
            x ? "/y" : "/x",
        );
    }
    if (x.length !== y.length) {
        return fail(
            "invalid_payload",
            `x has ${x.length} values and y ${y.length}`,
            "/y",
        );
    }
    const fields: Record<string, Float64Array> = {};
    for (const [name, input] of Object.entries(values.fields ?? {})) {
        const field = floatColumn(input);
        if (!field) {
            return fail(
                "invalid_payload",
                `field "${name}" must be an array of numbers or dates`,
                `/fields/${name}`,
            );
        }
        if (field.length !== x.length) {
            return fail(
                "invalid_payload",
                `field "${name}" has ${field.length} values and x ${x.length}`,
                `/fields/${name}`,
            );
        }
        fields[name] = field;
    }
    return { x, y, fields, hasFields: values.fields !== undefined };
}

/** A series' own state: its columns with their spare capacity, and where the points start. */
interface Slot {
    lineage: object;
    sorted: boolean;
    /** sorted along y (`sorted: "y"`) */
    sortedY: boolean;
    maxLength: number | undefined;
    hasFields: boolean;
    /** the field names, in order */
    names: string[];
    /** the columns' whole arrays: x, y, then the fields */
    columns: Float64Array[];
    /** the arrays are the store's own (a `set` keeps the caller's, which are never written) */
    owned: boolean;
    /** the place of point 0 in the arrays */
    offset: number;
    length: number;
    first: number;
    /** the running extent (infinities while the series has no value) */
    x0: number;
    x1: number;
    y0: number;
    y1: number;
    /**
     * once the series lost a point: the extremes of every point but the last (which `update`
     * may change), of y and, for an unsorted series, of x
     */
    sliding?: { readonly y: ExtentWindow; readonly x?: ExtentWindow };
    stored: StoredSeries;
}

const xOf = (slot: Slot, index: number) =>
    (slot.columns[0] as Float64Array)[slot.offset + index] as number;
const yOf = (slot: Slot, index: number) =>
    (slot.columns[1] as Float64Array)[slot.offset + index] as number;

/** The extent of the slot's points from scratch: one pass over them. */
function scanExtent(slot: Slot) {
    let x0 = Number.POSITIVE_INFINITY;
    let x1 = Number.NEGATIVE_INFINITY;
    let y0 = Number.POSITIVE_INFINITY;
    let y1 = Number.NEGATIVE_INFINITY;
    for (let i = 0; i < slot.length; i++) {
        const vy = yOf(slot, i);
        if (Number.isNaN(vy)) continue;
        const vx = xOf(slot, i);
        if (vx < x0) x0 = vx;
        if (vx > x1) x1 = vx;
        if (vy < y0) y0 = vy;
        if (vy > y1) y1 = vy;
    }
    slot.x0 = x0;
    slot.x1 = x1;
    slot.y0 = y0;
    slot.y1 = y1;
}

/** Adds the points `[from, to)` to the slot's running extent. */
function growExtent(slot: Slot, from: number, to: number) {
    for (let i = from; i < to; i++) {
        const vy = yOf(slot, i);
        if (Number.isNaN(vy)) continue;
        const vx = xOf(slot, i);
        if (vx < slot.x0) slot.x0 = vx;
        if (vx > slot.x1) slot.x1 = vx;
        if (vy < slot.y0) slot.y0 = vy;
        if (vy > slot.y1) slot.y1 = vy;
    }
    streamWork.read += (to - from) * 2;
}

/** Puts the points `[from, to)` in the slot's sliding window (gaps have no value to count). */
function pushWindow(slot: Slot, from: number, to: number) {
    const sliding = slot.sliding;
    if (!sliding || to <= from) return;
    for (let i = from; i < to; i++) {
        const vy = yOf(slot, i);
        if (Number.isNaN(vy)) continue;
        sliding.y.push(slot.first + i, vy);
        if (sliding.x) {
            // a point with no x has a y and no place: out of the x extent, as a scan leaves it
            const vx = xOf(slot, i);
            if (!Number.isNaN(vx)) sliding.x.push(slot.first + i, vx);
        }
    }
    streamWork.read += (to - from) * (sliding.x ? 2 : 1);
}

/** The slot's extent from its sliding window and its last point. */
function windowExtent(slot: Slot) {
    const sliding = slot.sliding as NonNullable<Slot["sliding"]>;
    const last = slot.length - 1;
    const lastY = last >= 0 ? yOf(slot, last) : Number.NaN;
    const counted = !Number.isNaN(lastY);
    slot.y0 = counted ? Math.min(sliding.y.low(), lastY) : sliding.y.low();
    slot.y1 = counted ? Math.max(sliding.y.high(), lastY) : sliding.y.high();
    if (sliding.x) {
        const lastX = last >= 0 ? xOf(slot, last) : Number.NaN;
        const placed = counted && !Number.isNaN(lastX);
        slot.x0 = placed ? Math.min(sliding.x.low(), lastX) : sliding.x.low();
        slot.x1 = placed ? Math.max(sliding.x.high(), lastX) : sliding.x.high();
        streamWork.read += 2;
        return;
    }
    // a sorted series: its first and last points with a value
    let low = 0;
    while (low <= last && Number.isNaN(yOf(slot, low))) low++;
    let high = last;
    while (high >= low && Number.isNaN(yOf(slot, high))) high--;
    streamWork.read += low + 1 + (last - high) + 3;
    slot.x0 = low <= high ? xOf(slot, low) : Number.POSITIVE_INFINITY;
    slot.x1 = low <= high ? xOf(slot, high) : Number.NEGATIVE_INFINITY;
}

/** Creates an empty data store. */
export function createChartData<T extends ChartTypes = ChartTypes>(
    options: ChartDataOptions = {},
): ChartData<T> {
    const slots = new Map<string, Slot>();
    const listeners = new Set<(seriesId: string, change: DataChange) => void>();
    let revision = 0;
    /** each series' count of changes, kept after a `delete` so a count never comes back */
    const counts = new Map<string, number>();
    /** a change of a series: the store's count and the series' own, which it returns */
    const bump = (seriesId: string) => {
        revision += 1;
        const count = (counts.get(seriesId) ?? 0) + 1;
        counts.set(seriesId, count);
        return count;
    };

    const notify = (seriesId: string, change: DataChange) => {
        for (const listener of [...listeners]) listener(seriesId, change);
    };

    /** The slot as the series readers get: views of exactly its points, at its revision. */
    const snapshot = (slot: Slot, revision: number) => {
        const view = (column: Float64Array) =>
            slot.offset === 0 && column.length === slot.length
                ? column
                : column.subarray(slot.offset, slot.offset + slot.length);
        const fields: Record<string, Float64Array> = {};
        slot.names.forEach((name, index) => {
            fields[name] = view(slot.columns[index + 2] as Float64Array);
        });
        slot.stored = {
            x: view(slot.columns[0] as Float64Array),
            y: view(slot.columns[1] as Float64Array),
            ...(slot.hasFields ? { fields: Object.freeze(fields) } : {}),
            length: slot.length,
            revision,
            sorted: slot.sorted,
            ...(slot.sortedY ? { sortedY: true } : {}),
            extent:
                slot.x0 <= slot.x1
                    ? { x: [slot.x0, slot.x1], y: [slot.y0, slot.y1] }
                    : undefined,
            first: slot.first,
            lineage: slot.lineage,
        };
    };

    /**
     * Room for `more` points after the slot's last, in arrays the store may write: new arrays
     * of twice the need when there is none (the old ones stay as they were, for whoever still
     * reads an earlier snapshot).
     */
    const reserve = (slot: Slot, more: number) => {
        const need = slot.offset + slot.length + more;
        const capacity = (slot.columns[0] as Float64Array).length;
        if (slot.owned && need <= capacity) return;
        const size = Math.max(
            1024,
            2 * Math.max(slot.length + more, slot.maxLength ?? 0),
        );
        slot.columns = slot.columns.map((column) => {
            const grown = new Float64Array(size);
            grown.set(column.subarray(slot.offset, slot.offset + slot.length));
            return grown;
        });
        streamWork.read += slot.length * slot.columns.length;
        streamWork.written += slot.length * slot.columns.length;
        slot.offset = 0;
        slot.owned = true;
    };

    /** The sliding window of a series about to lose a point: one pass over it, once. */
    const startWindow = (slot: Slot) => {
        if (slot.sliding) return;
        slot.sliding = {
            y: createExtentWindow(),
            ...(slot.sorted ? {} : { x: createExtentWindow() }),
        };
        pushWindow(slot, 0, slot.length - 1);
    };

    const set: ChartData["set"] = (seriesId, values, setOptions = {}) => {
        const columns = readColumns(values);
        if ("ok" in columns) return columns;
        const sortedY = setOptions.sorted === "y";
        const sorted = !sortedY && (setOptions.sorted ?? true);
        if (sorted || sortedY) {
            const along = sortedY ? columns.y : columns.x;
            const name = sortedY ? "y" : "x";
            for (let i = 0; i < along.length; i++) {
                const value = along[i] as number;
                if (
                    Number.isNaN(value) ||
                    (i > 0 && value < (along[i - 1] as number))
                ) {
                    return fail(
                        "invalid_payload",
                        sortedY
                            ? `y is not ascending at index ${i}`
                            : `x is not ascending at index ${i} (pass { sorted: false } for a scatter)`,
                        `/${name}/${i}`,
                    );
                }
            }
        }
        // a count: whole and never negative; one that is not finite is no limit
        const limit = setOptions.maxLength ?? options.maxLength;
        const maxLength =
            limit !== undefined && Number.isFinite(limit)
                ? Math.max(0, Math.floor(limit))
                : undefined;
        const given = columns.x.length;
        // more points than the series keeps: its last ones
        const offset =
            maxLength !== undefined ? Math.max(0, given - maxLength) : 0;
        const names = Object.keys(columns.fields);
        const slot: Slot = {
            lineage: {},
            sorted,
            sortedY,
            maxLength,
            hasFields: columns.hasFields,
            names,
            columns: [
                columns.x,
                columns.y,
                ...names.map((name) => columns.fields[name] as Float64Array),
            ],
            owned: false,
            offset,
            length: given - offset,
            first: 0,
            x0: 0,
            x1: 0,
            y0: 0,
            y1: 0,
            stored: undefined as unknown as StoredSeries,
        };
        scanExtent(slot);
        const seriesRevision = bump(seriesId);
        snapshot(slot, seriesRevision);
        slots.set(seriesId, slot);
        notify(seriesId, { kind: "set", appended: 0, dropped: 0 });
        return { ok: true, value: { seriesId, revision: seriesRevision } };
    };

    return {
        set,
        append(seriesId, values) {
            const slot = slots.get(seriesId);
            if (!slot) {
                const made = set(seriesId, values);
                if (!made.ok) return made;
                const stored = slots.get(seriesId)?.stored as StoredSeries;
                return {
                    ok: true,
                    value: {
                        seriesId,
                        revision: stored.revision,
                        appended: stored.length,
                        dropped: 0,
                        length: stored.length,
                    },
                };
            }
            const columns = readColumns(values);
            if ("ok" in columns) return columns;
            const names = Object.keys(columns.fields);
            const unknown = names.find((name) => !slot.names.includes(name));
            const missing = slot.names.find((name) => !names.includes(name));
            if (unknown !== undefined || missing !== undefined) {
                return fail(
                    "invalid_payload",
                    unknown !== undefined
                        ? `the series has no field "${unknown}"`
                        : `the series' field "${missing}" is missing`,
                    `/fields/${unknown ?? missing}`,
                );
            }
            const count = columns.x.length;
            if (slot.sorted || slot.sortedY) {
                const along = slot.sortedY ? columns.y : columns.x;
                let before =
                    slot.length > 0
                        ? (slot.sortedY ? yOf : xOf)(slot, slot.length - 1)
                        : Number.NEGATIVE_INFINITY;
                for (let i = 0; i < count; i++) {
                    const value = along[i] as number;
                    if (Number.isNaN(value) || value < before) {
                        return fail(
                            "refused",
                            slot.sortedY
                                ? `y is lower than the point before it at index ${i} of the appended points`
                                : `x is older than the point before it at index ${i} of the appended points`,
                            `/${slot.sortedY ? "y" : "x"}/${i}`,
                        );
                    }
                    before = value;
                }
                streamWork.read += count + 1;
            }
            if (count === 0) {
                return {
                    ok: true,
                    value: {
                        seriesId,
                        revision: slot.stored.revision,
                        appended: 0,
                        dropped: 0,
                        length: slot.length,
                    },
                };
            }
            const before = slot.length;
            const dropped =
                slot.maxLength !== undefined
                    ? Math.max(0, before + count - slot.maxLength)
                    : 0;
            if (dropped > 0) startWindow(slot);
            reserve(slot, count);
            const at = slot.offset + before;
            (slot.columns[0] as Float64Array).set(columns.x, at);
            (slot.columns[1] as Float64Array).set(columns.y, at);
            slot.names.forEach((name, index) => {
                (slot.columns[index + 2] as Float64Array).set(
                    columns.fields[name] as Float64Array,
                    at,
                );
            });
            streamWork.read += count * slot.columns.length;
            streamWork.written += count * slot.columns.length;
            slot.length = before + count;
            if (slot.sliding) {
                // the point that was last, and the new ones but the newest
                pushWindow(slot, Math.max(0, before - 1), slot.length - 1);
                slot.offset += dropped;
                slot.length -= dropped;
                slot.first += dropped;
                slot.sliding.y.dropBefore(slot.first);
                slot.sliding.x?.dropBefore(slot.first);
                windowExtent(slot);
            } else {
                growExtent(slot, before, slot.length);
            }
            const seriesRevision = bump(seriesId);
            snapshot(slot, seriesRevision);
            notify(seriesId, { kind: "append", appended: count, dropped });
            return {
                ok: true,
                value: {
                    seriesId,
                    revision: seriesRevision,
                    appended: count,
                    dropped,
                    length: slot.length,
                },
            };
        },
        update(seriesId, point) {
            const slot = slots.get(seriesId);
            if (!slot || slot.length === 0) {
                return fail(
                    "not_found",
                    slot
                        ? `Series "${seriesId}" has no point to update`
                        : `No series "${seriesId}"`,
                );
            }
            const last = slot.length - 1;
            const x =
                point.x instanceof Date
                    ? point.x.getTime()
                    : (point.x ?? xOf(slot, last));
            if (typeof x !== "number") {
                return fail(
                    "invalid_payload",
                    "x must be a number or a date",
                    "/x",
                );
            }
            if (
                slot.sorted &&
                (Number.isNaN(x) || (last > 0 && x < xOf(slot, last - 1)))
            ) {
                return fail(
                    "refused",
                    "x is older than the point before the last",
                    "/x",
                );
            }
            if (slot.sortedY && point.y !== undefined) {
                const y = point.y ?? Number.NaN;
                if (
                    typeof y !== "number" ||
                    Number.isNaN(y) ||
                    (last > 0 && y < yOf(slot, last - 1))
                ) {
                    return fail(
                        "refused",
                        "y is lower than the point before the last",
                        "/y",
                    );
                }
            }
            const unknown = Object.keys(point.fields ?? {}).find(
                (name) => !slot.names.includes(name),
            );
            if (unknown !== undefined) {
                return fail(
                    "invalid_payload",
                    `the series has no field "${unknown}"`,
                    `/fields/${unknown}`,
                );
            }
            // the value replaced may be an extreme: the sliding window answers without it
            startWindow(slot);
            reserve(slot, 0);
            const at = slot.offset + last;
            (slot.columns[0] as Float64Array)[at] = x;
            if (point.y !== undefined) {
                (slot.columns[1] as Float64Array)[at] = point.y ?? Number.NaN;
            }
            for (const [name, value] of Object.entries(point.fields ?? {})) {
                (slot.columns[slot.names.indexOf(name) + 2] as Float64Array)[
                    at
                ] = value ?? Number.NaN;
            }
            streamWork.written += slot.columns.length;
            windowExtent(slot);
            const seriesRevision = bump(seriesId);
            snapshot(slot, seriesRevision);
            notify(seriesId, { kind: "update", appended: 0, dropped: 0 });
            return { ok: true, value: { seriesId, revision: seriesRevision } };
        },
        get: (seriesId) => slots.get(seriesId)?.stored,
        delete(seriesId) {
            const deleted = slots.delete(seriesId);
            if (deleted) {
                bump(seriesId);
                notify(seriesId, { kind: "delete", appended: 0, dropped: 0 });
            }
            return deleted;
        },
        revision: (seriesId) =>
            seriesId === undefined
                ? revision
                : (slots.get(seriesId)?.stored.revision ?? 0),
        subscribe(listener) {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
    };
}
