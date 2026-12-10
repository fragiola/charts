import type {
    Annotation,
    AnnotationIdOf,
    AnnotationJson,
    AxisDescriptor,
    AxisJson,
    AxisRange,
    Brush,
    ChartFocus,
    ChartTypes,
    PointRef,
    SeriesDescriptor,
    SeriesJson,
} from "../model/chart-types.ts";
import type { Range } from "../scale/range.ts";
import type { ValidationIssue } from "../schema/json-schema.ts";
import type { WeekStart } from "../tick/time-ticks.ts";

/** An empty payload or result object. */
export type Empty = { readonly [key: string]: never };

/** Zoom an axis to a domain, or by a factor around a value (< 1 zooms in). */
export type ViewportZoomPayload<T extends ChartTypes = ChartTypes> =
    | { readonly axisId: T["axisId"]; readonly domain: Range }
    | {
          readonly axisId: T["axisId"];
          readonly factor: number;
          readonly around: number;
      };

/** An axis' zoomed domain after a viewport command; `null` when it shows its whole extent. */
export interface ViewportResult<T extends ChartTypes = ChartTypes> {
    readonly axisId: T["axisId"];
    readonly domain: Range | null;
}

export interface SelectionPayload<T extends ChartTypes = ChartTypes> {
    readonly points: readonly PointRef<T>[];
}

export interface SelectionResult<T extends ChartTypes = ChartTypes> {
    readonly points: readonly PointRef<T>[];
}

/**
 * What `axis.set` changes: any field of an axis but its id and its dimension. A field left out
 * stays as it is; `null` removes an optional one (the axis goes back to its default).
 */
export type AxisPatch = { readonly scale?: AxisDescriptor["scale"] } & {
    readonly [K in Exclude<
        keyof AxisDescriptor,
        "id" | "dimension" | "scale"
    >]?: AxisDescriptor[K] | null;
};

/**
 * What `series.set` changes: a series' kind, its axes and its options. A field left out stays
 * as it is; `null` removes an option (the series goes back to its default).
 */
export type SeriesPatch<T extends ChartTypes = ChartTypes> = {
    readonly kind?: SeriesDescriptor["kind"];
    readonly xAxisId?: T["axisId"];
    readonly yAxisId?: T["axisId"];
} & {
    readonly [K in
        | "stack"
        | "curve"
        | "connectGaps"
        | "orientation"
        | "sizeRange"]?: SeriesDescriptor[K] | null;
};

/** One command as JSON: what `dispatch` takes and a batch holds. */
export interface CommandEnvelope {
    readonly command: string;
    readonly payload?: unknown;
}

/** One command of a batch, typed: any command but a batch, with its payload. */
export type BatchEntry<T extends ChartTypes = ChartTypes> = {
    [C in Exclude<CommandName, "batch">]: Empty extends PayloadOf<C, T>
        ? { readonly command: C; readonly payload?: PayloadOf<C, T> }
        : { readonly command: C; readonly payload: PayloadOf<C, T> };
}[Exclude<CommandName, "batch">];

/** Every command: its payload and its result. Keys are `<entity>.<verb>`. */
export interface CommandMap<T extends ChartTypes = ChartTypes> {
    "chart.set": {
        payload: {
            readonly timeZone?: string | null;
            readonly weekStart?: WeekStart | null;
        };
        result: {
            readonly timeZone: string | null;
            readonly weekStart: WeekStart | null;
        };
    };
    "axis.add": { payload: AxisJson<T>; result: AxisDescriptor<T> };
    "axis.set": {
        payload: { readonly axisId: T["axisId"] } & AxisPatch;
        result: AxisDescriptor<T>;
    };
    "axis.remove": {
        payload: { readonly axisId: T["axisId"] };
        result: { readonly axisId: T["axisId"] };
    };
    "series.add": {
        payload: SeriesJson<T> & {
            /** where it goes among the series, from 0 (default: last) */
            readonly index?: number;
        };
        result: SeriesDescriptor<T>;
    };
    "series.set": {
        payload: { readonly seriesId: T["seriesId"] } & SeriesPatch<T>;
        result: SeriesDescriptor<T>;
    };
    "series.move": {
        payload: { readonly seriesId: T["seriesId"]; readonly index: number };
        result: { readonly seriesId: T["seriesId"]; readonly index: number };
    };
    "series.remove": {
        payload: { readonly seriesId: T["seriesId"] };
        result: { readonly seriesId: T["seriesId"] };
    };
    "series.hide": {
        payload: { readonly seriesId: T["seriesId"] };
        result: { readonly seriesId: T["seriesId"]; readonly hidden: boolean };
    };
    "series.show": {
        payload: { readonly seriesId: T["seriesId"] };
        result: { readonly seriesId: T["seriesId"]; readonly hidden: boolean };
    };
    "series.toggle": {
        payload: { readonly seriesId: T["seriesId"] };
        result: { readonly seriesId: T["seriesId"]; readonly hidden: boolean };
    };
    "viewport.zoom": {
        payload: ViewportZoomPayload<T>;
        result: ViewportResult<T>;
    };
    "viewport.pan": {
        payload: { readonly axisId: T["axisId"]; readonly by: number };
        result: ViewportResult<T>;
    };
    "viewport.fit": {
        payload:
            | { readonly ranges: readonly AxisRange<T>[] }
            | { readonly to: "brush" };
        result: { readonly axes: readonly ViewportResult<T>[] };
    };
    "viewport.reset": {
        payload: { readonly axisId?: T["axisId"] };
        result: { readonly axisIds: readonly T["axisId"][] };
    };
    "viewport.follow": {
        payload: { readonly axisId: T["axisId"]; readonly follow?: boolean };
        result: ViewportResult<T> & { readonly following: boolean };
    };
    "brush.set": { payload: Brush<T>; result: Brush<T> };
    "brush.clear": { payload: Empty; result: null };
    "selection.set": {
        payload: SelectionPayload<T>;
        result: SelectionResult<T>;
    };
    "selection.add": {
        payload: SelectionPayload<T>;
        result: SelectionResult<T>;
    };
    "selection.remove": {
        payload: SelectionPayload<T>;
        result: SelectionResult<T>;
    };
    "selection.toggle": {
        payload: SelectionPayload<T>;
        result: SelectionResult<T>;
    };
    "selection.clear": { payload: Empty; result: SelectionResult<T> };
    "series.focus": {
        payload: { readonly seriesId: T["seriesId"] };
        result: { readonly seriesId: T["seriesId"] };
    };
    "point.focus": { payload: PointRef<T>; result: PointRef<T> };
    "point.blur": { payload: Empty; result: null };
    "focus.next": { payload: Empty; result: ChartFocus<T> };
    "focus.previous": { payload: Empty; result: ChartFocus<T> };
    "focus.first": {
        payload: { readonly scope?: "view" | "all" };
        result: ChartFocus<T>;
    };
    "focus.last": {
        payload: { readonly scope?: "view" | "all" };
        result: ChartFocus<T>;
    };
    "focus.page": {
        payload: { readonly to: "next" | "previous" };
        result: ChartFocus<T>;
    };
    "focus.across": {
        payload: { readonly to: "next" | "previous" };
        result: ChartFocus<T>;
    };
    "focus.in": { payload: Empty; result: ChartFocus<T> };
    "focus.out": { payload: Empty; result: ChartFocus<T> };
    "annotation.add": {
        payload: {
            readonly annotation: AnnotationJson<T>;
            /** where it goes among the annotations, from 0 (default: last) */
            readonly index?: number;
        };
        result: Annotation<T>;
    };
    "annotation.set": {
        payload: { readonly annotation: AnnotationJson<T> };
        result: Annotation<T>;
    };
    "annotation.remove": {
        payload: { readonly annotationId: AnnotationIdOf<T> };
        result: { readonly annotationId: AnnotationIdOf<T> };
    };
    "points.shift": {
        payload: { readonly seriesId: T["seriesId"]; readonly by: number };
        result: {
            readonly seriesId: T["seriesId"];
            readonly by: number;
            /** the references that fell before the series' first point and were let go */
            readonly dropped: number;
        };
    };
    batch: {
        payload: { readonly commands: readonly BatchEntry<T>[] };
        result: { readonly results: readonly unknown[] };
    };
}

export type CommandName = keyof CommandMap;
export type PayloadOf<
    C extends CommandName,
    T extends ChartTypes = ChartTypes,
> = CommandMap<T>[C]["payload"];
export type ResultOf<
    C extends CommandName,
    T extends ChartTypes = ChartTypes,
> = CommandMap<T>[C]["result"];

/** Why a command did not apply. */
export type CommandErrorCode =
    /** no command has this name */
    | "unknown_command"
    /** the envelope or the payload does not match its JSON Schema */
    | "invalid_payload"
    /** the payload names a series, an axis or an annotation the chart does not have */
    | "not_found"
    /** a rule of the chart forbids it (the message says which) */
    | "refused"
    /** a middleware said no */
    | "vetoed"
    /** a middleware threw, or answered without running the command */
    | "middleware_error";

export interface CommandError {
    readonly code: CommandErrorCode;
    readonly message: string;
    /** the JSON Pointer of the payload field at fault, when there is one */
    readonly path?: string;
    readonly issues?: readonly ValidationIssue[];
}

/** What every command (and every engine action) returns: never a throw. */
export type CommandResult<R = unknown> =
    | { readonly ok: true; readonly value: R }
    | { readonly ok: false; readonly error: CommandError };
