// The data store: series values as typed arrays, by series id, outside the model (AGENTS.md
// rule 5, docs/decisions.md). Each series has a revision; the engine recomputes a series'
// geometry only when its revision (or the view) changed.
import type { CommandResult } from "../commands/command-types.ts";
import type { Range } from "../scale/range.ts";
import { type ColumnInput, floatColumn } from "./float-column.ts";
import type { SeriesData } from "./series-data.ts";

/**
 * A series' values as `set` takes them: `Float64Array`s are stored as they are (no copy); other
 * typed arrays and plain arrays of numbers and `Date`s are copied once into `Float64Array`s (a
 * `Date` as its epoch milliseconds, `null` and `undefined` as gaps). Rows of objects and strings
 * go through `createDataTable`.
 */
export interface SeriesInput {
    readonly x: ColumnInput;
    readonly y: ColumnInput;
    readonly fields?: { readonly [name: string]: ColumnInput };
}

/** A series as stored: its arrays, revision and extents (computed once, when it is set). */
export interface StoredSeries extends SeriesData {
    readonly length: number;
    readonly revision: number;
    /** x is ascending (required for lines and areas) */
    readonly sorted: boolean;
    /** the extents of x and y, gaps left out; undefined for a series with no finite value */
    readonly extent: { readonly x: Range; readonly y: Range } | undefined;
}

export interface SetOptions {
    /** `false` for a series whose x is not ascending (a scatter); default `true`, validated */
    readonly sorted?: boolean;
}

export interface ChartData {
    /** stores a series' values; refused (never thrown) when they are not valid */
    set(
        seriesId: string,
        values: SeriesInput,
        options?: SetOptions,
    ): CommandResult<{ readonly seriesId: string; readonly revision: number }>;
    get(seriesId: string): StoredSeries | undefined;
    delete(seriesId: string): boolean;
    /** a series' revision (0 when it has none); the store's own when no id is given */
    revision(seriesId?: string): number;
    subscribe(listener: (seriesId: string) => void): () => void;
}

function extentOf(x: Float64Array, y: Float64Array): StoredSeries["extent"] {
    let x0 = Number.POSITIVE_INFINITY;
    let x1 = Number.NEGATIVE_INFINITY;
    let y0 = Number.POSITIVE_INFINITY;
    let y1 = Number.NEGATIVE_INFINITY;
    for (let i = 0; i < x.length; i++) {
        const vy = y[i] as number;
        if (Number.isNaN(vy)) continue;
        const vx = x[i] as number;
        if (vx < x0) x0 = vx;
        if (vx > x1) x1 = vx;
        if (vy < y0) y0 = vy;
        if (vy > y1) y1 = vy;
    }
    return x0 <= x1 ? { x: [x0, x1], y: [y0, y1] } : undefined;
}

/** Creates an empty data store. */
export function createChartData(): ChartData {
    const series = new Map<string, StoredSeries>();
    const listeners = new Set<(seriesId: string) => void>();
    let revision = 0;

    const notify = (seriesId: string) => {
        for (const listener of [...listeners]) listener(seriesId);
    };

    return {
        set(seriesId, values, options = {}) {
            const x = floatColumn(values.x);
            const y = floatColumn(values.y);
            if (!x || !y) {
                return {
                    ok: false,
                    error: {
                        code: "invalid_payload",
                        message: "x and y must be arrays of numbers or dates",
                        path: x ? "/y" : "/x",
                    },
                };
            }
            if (x.length !== y.length) {
                return {
                    ok: false,
                    error: {
                        code: "invalid_payload",
                        message: `x has ${x.length} values and y ${y.length}`,
                        path: "/y",
                    },
                };
            }
            const fields: Record<string, Float64Array> = {};
            for (const [name, input] of Object.entries(values.fields ?? {})) {
                const field = floatColumn(input);
                if (!field) {
                    return {
                        ok: false,
                        error: {
                            code: "invalid_payload",
                            message: `field "${name}" must be an array of numbers or dates`,
                            path: `/fields/${name}`,
                        },
                    };
                }
                fields[name] = field;
                if (field.length !== x.length) {
                    return {
                        ok: false,
                        error: {
                            code: "invalid_payload",
                            message: `field "${name}" has ${field.length} values and x ${x.length}`,
                            path: `/fields/${name}`,
                        },
                    };
                }
            }
            const sorted = options.sorted ?? true;
            if (sorted) {
                for (let i = 0; i < x.length; i++) {
                    const value = x[i] as number;
                    if (
                        Number.isNaN(value) ||
                        (i > 0 && value < (x[i - 1] as number))
                    ) {
                        return {
                            ok: false,
                            error: {
                                code: "invalid_payload",
                                message: `x is not ascending at index ${i} (pass { sorted: false } for a scatter)`,
                                path: `/x/${i}`,
                            },
                        };
                    }
                }
            }
            revision += 1;
            series.set(seriesId, {
                x,
                y,
                ...(values.fields ? { fields: Object.freeze(fields) } : {}),
                length: x.length,
                revision,
                sorted,
                extent: extentOf(x, y),
            });
            notify(seriesId);
            return { ok: true, value: { seriesId, revision } };
        },
        get: (seriesId) => series.get(seriesId),
        delete(seriesId) {
            const deleted = series.delete(seriesId);
            if (deleted) {
                revision += 1;
                notify(seriesId);
            }
            return deleted;
        },
        revision: (seriesId) =>
            seriesId === undefined
                ? revision
                : (series.get(seriesId)?.revision ?? 0),
        subscribe(listener) {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
    };
}
