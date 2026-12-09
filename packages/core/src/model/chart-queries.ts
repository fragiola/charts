import type { CommandName } from "../commands/command-types.ts";
import type { JsonSchema } from "../schema/json-schema.ts";
import type {
    AxisDescriptor,
    Brush,
    ChartDocument,
    ChartState,
    ChartTypes,
    PointRef,
    SeriesDescriptor,
    Viewport,
} from "./chart-types.ts";

/** A command as `get("commands")` lists it: a tool definition. */
export interface CommandInfo {
    readonly name: CommandName;
    /** what the command does and when to use it, written for an assistant choosing a tool */
    readonly description: string;
    readonly payloadSchema: JsonSchema;
    readonly resultSchema: JsonSchema;
}

/** Every `get` key: its payload and its value. */
export interface ChartGetMap<T extends ChartTypes = ChartTypes> {
    /** the document, as a copy: what an app saves (beside its data) */
    "chart-json": { payload: undefined; value: ChartDocument<T> };
    /** the committed state itself: frozen, the same object while nothing changes */
    "chart-state": { payload: undefined; value: ChartState<T> };
    /** every command with its description and JSON Schemas: an assistant's tools */
    commands: { payload: undefined; value: readonly CommandInfo[] };
    "series-by": {
        payload: { readonly id: T["seriesId"] };
        value: SeriesDescriptor<T> | undefined;
    };
    "axis-by": {
        payload: { readonly id: T["axisId"] };
        value: AxisDescriptor<T> | undefined;
    };
    "visible-series": {
        payload: undefined;
        value: readonly SeriesDescriptor<T>[];
    };
    /** the chart's time zone as a name `Intl` takes: the document's, else the host's */
    "time-zone": { payload: undefined; value: string };
    viewport: { payload: undefined; value: Viewport };
    /** the zoomed axes that follow the end of their extent as the data grows */
    follow: { payload: undefined; value: readonly T["axisId"][] };
    brush: { payload: undefined; value: Brush<T> | null };
    selection: { payload: undefined; value: readonly PointRef<T>[] };
    "focused-point": { payload: undefined; value: PointRef<T> | null };
}

/** Every `is` key and its payload. */
export interface ChartIsMap<T extends ChartTypes = ChartTypes> {
    "series-hidden": { readonly seriesId: T["seriesId"] };
    "point-selected": PointRef<T>;
    "point-focused": PointRef<T>;
    /** any axis is zoomed */
    "viewport-zoomed": undefined;
    "axis-zoomed": { readonly axisId: T["axisId"] };
    /**
     * the axis shows the end of its data and will as it grows: it is not zoomed, or it is and
     * follows (`viewport.follow`)
     */
    "axis-following": { readonly axisId: T["axisId"] };
}

export type ChartGetKey = keyof ChartGetMap;
export type ChartIsKey = keyof ChartIsMap;
