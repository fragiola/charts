// The rules a root (`Chart.Root`, in every adapter) follows to make and keep its chart: the
// model it creates (with the uncontrolled seeds), the engine it creates over it (its layout, and
// the size and hover of the engine it replaces), the controlled values it brings to the model by
// commands, and what a commit changed for its change callbacks. Moved from packages/react's root
// (Epic #43), so the adapters render and wire only; what a root holds between renders (`next`:
// the table of its rows, its own store, the keys of its model and engine) moved from the React,
// Vue and Angular roots in Epic #51, before a fourth adapter wrote it again.
import { restoreCommands } from "../commands/restore-commands.ts";
import { type ChartData, createChartData } from "../data/create-chart-data.ts";
import {
    type Cell,
    createDataTable,
    type DataTable,
} from "../data/create-data-table.ts";
import { dataExtentOf } from "../data/data-extent-of.ts";
import { type ChartSource, chartSource } from "../defaults/chart-source.ts";
import type { AxisSpec, SeriesSpec } from "../defaults/chart-spec.ts";
import type { Direction } from "../geometry/inline-range.ts";
import type { ChartLayout } from "../marks/chart-layout.ts";
import type {
    Annotation,
    Brush,
    ChartDocument,
    ChartFocus,
    ChartState,
    ChartTypes,
    PointRef,
    Viewport,
} from "../model/chart-types.ts";
import {
    type ChartModel,
    type CommandEvent,
    createChartModel,
} from "../model/create-chart-model.ts";
import type { NavigationOptions } from "../navigation/navigate.ts";
import type { ValidationIssue } from "../schema/json-schema.ts";
import {
    type ChartTableNames,
    chartDataTable,
} from "../table/chart-data-table.ts";
import {
    type ChartEngine,
    type ChartEngineOptions,
    createChartEngine,
} from "./chart-engine.ts";
import type { ChartHost, Size } from "./chart-host.ts";
import type { Insets } from "./engine-types.ts";
import type { TouchAction } from "./structural-style.ts";

/**
 * The values a root controls (each one given is brought to the model when it differs from the
 * model's) or seeds a model it creates with (`viewport`, `hiddenSeries`, `selection`, `brush`,
 * `annotations`).
 */
export interface ChartRootControlled<T extends ChartTypes = ChartTypes> {
    readonly viewport?: Viewport | undefined;
    readonly hiddenSeries?: readonly T["seriesId"][] | undefined;
    readonly selection?: readonly PointRef<T>[] | undefined;
    /** `null`: no brush (`brush.clear`) */
    readonly brush?: Brush<T> | null | undefined;
    /** `null`: no focused point (`point.blur`) */
    readonly focusedPoint?: PointRef<T> | null | undefined;
    /** the annotations, in order (`[]`: none), brought by `annotation.*` commands in one batch */
    readonly annotations?: readonly Annotation<T>[] | undefined;
}

/** What a root's model is made from, beside its document. */
export interface ChartRootModelOptions<T extends ChartTypes = ChartTypes> {
    readonly data: ChartData<T>;
    /** the layout: an axis' full domain is its extent when it has one, else the data's */
    readonly layout?: ChartLayout | undefined;
    readonly navigation?: NavigationOptions | undefined;
    /** the uncontrolled seeds, applied before anything listens */
    readonly defaults?: ChartRootControlled<T> | undefined;
}

/** What a root's engine is made from. */
export interface ChartRootEngineOptions<T extends ChartTypes = ChartTypes>
    extends ChartEngineOptions<T> {
    /** the space kept around the plot */
    readonly insets: Insets;
    readonly direction: Direction;
    /** the size the chart is computed for before its element is measured */
    readonly initialSize?: Size | undefined;
    /**
     * the engine this one replaces, and the model it was over: the new one starts at its size,
     * and, over the same model, with the pointer where it was
     */
    readonly previous?:
        | { readonly engine: ChartEngine<T>; readonly model: ChartModel<T> }
        | undefined;
}

/**
 * What a commit changed, for a root's change callbacks: a key is present when its value changed
 * (`brush` and `focusedPoint` may be `null`), `focus` when the keyboard's focus moved at any level.
 */
export interface ChartRootChanges<T extends ChartTypes = ChartTypes> {
    readonly viewport?: Viewport;
    readonly hiddenSeries?: readonly T["seriesId"][];
    readonly selection?: readonly PointRef<T>[];
    readonly brush?: Brush<T> | null;
    readonly focusedPoint?: PointRef<T> | null;
    readonly focus?: ChartFocus<T>;
}

/** The sizing a root is given. */
export interface ChartRootSizing {
    readonly initialSize?: Size | undefined;
    readonly width?: number | string | undefined;
    readonly height?: number | string | undefined;
    readonly aspect?: number | undefined;
}

/** A root's chart: what every part of it reaches. */
export interface ChartRootChart<T extends ChartTypes = ChartTypes> {
    readonly model: ChartModel<T>;
    readonly engine: ChartEngine<T>;
    readonly data: ChartData<T>;
}

/** What is read only when a root makes a model or an engine (never followed). */
export interface ChartRootMade<T extends ChartTypes = ChartTypes>
    extends ChartRootSizing {
    /** the uncontrolled seeds of a model the root creates */
    readonly defaults?: ChartRootControlled<T> | undefined;
    readonly host?: ChartHost | undefined;
    readonly announceData?: number | false | undefined;
    /** the reading direction an engine is made with (default `ltr`) */
    readonly direction?: Direction | undefined;
}

/** What a root is given, as `chartRoot.next` reads it. */
export interface ChartRootInput<T extends ChartTypes = ChartTypes> {
    /** the app's document, or `undefined` for none */
    readonly document: ChartDocument<T> | undefined;
    readonly model?: ChartModel<T> | undefined;
    readonly data?: ChartData<T> | undefined;
    readonly rows?: readonly object[] | undefined;
    readonly columns?:
        | { readonly [field: string]: ArrayLike<Cell> }
        | undefined;
    readonly table?: DataTable | undefined;
    readonly series?: readonly SeriesSpec[] | undefined;
    readonly axes?: { readonly [axisId: string]: AxisSpec } | undefined;
    readonly timeZone?: string | undefined;
    readonly extents?: "fixed" | "data" | undefined;
    readonly layout?: ChartLayout | undefined;
    readonly navigation?: NavigationOptions | undefined;
    readonly insets?: Partial<Insets> | undefined;
    readonly zoomAxisId?: T["axisId"] | undefined;
    readonly brushAxisIds?: readonly T["axisId"][] | undefined;
    readonly dragAction?: "pan" | "brush" | undefined;
    readonly touchAction?: TouchAction | undefined;
    readonly keymap?: ChartEngineOptions<T>["keymap"] | undefined;
    /** what is read only when a model or an engine is made (an adapter reads it unfollowed) */
    readonly made: () => ChartRootMade<T>;
}

/**
 * What a root holds of its chart between renders (`chartRoot.next`): the same `chart` while
 * nothing it is made from changed, and each other member the same object while it says the same.
 */
export interface ChartRootHeld<T extends ChartTypes = ChartTypes> {
    readonly chart: ChartRootChart<T>;
    /** the chart is made from `rows`, `columns` or `table` (no `model`, no `document`) */
    readonly fromRows: boolean;
    /** the chart inferred from the rows: `chartSource.commit` brings the chart to it */
    readonly source: ChartSource | undefined;
    /** the space kept around the plot (`chartRoot.insets`) */
    readonly insets: Insets;
    /** why the rows cannot draw the series; empty when they can */
    readonly issues: readonly ValidationIssue[];
    /** the app's own names, for the parts that label a column with them (`chartDataTable.names`) */
    readonly names: ChartTableNames | null;
}

/** What `next` compares and keeps, beside a held chart. */
interface Basis {
    readonly modelKey: readonly unknown[];
    readonly engineKey: readonly unknown[];
    /** the last document compared, and the content of the one the model was made from */
    readonly document: ChartDocument | undefined;
    readonly documentJson: string | undefined;
    readonly tableFrom: unknown;
    readonly table: DataTable | undefined;
    /** the store of a chart given none (empty unless made from rows) */
    readonly ownData: ChartData | undefined;
    readonly namesOf: unknown;
}

const bases = new WeakMap<ChartRootHeld, Basis>();

/** What stands for the document in the model's key while the chart is made from rows. */
const FROM_ROWS = "\u0000rows";
const EMPTY_DOCUMENT: ChartDocument = { version: 1, axes: [], series: [] };
const NO_ISSUES: readonly ValidationIssue[] = Object.freeze([]);

const sameKey = (a: readonly unknown[], b: readonly unknown[]) =>
    a.length === b.length &&
    a.every((value, index) => Object.is(value, b[index]));

const sameInsets = (a: Insets, b: Insets) =>
    a.top === b.top &&
    a.bottom === b.bottom &&
    a.start === b.start &&
    a.end === b.end;

const NO_INSETS: Insets = { top: 0, bottom: 0, start: 0, end: 0 };
/** Room for the default axes of a chart made from rows. */
const ROWS_INSETS: Insets = { top: 8, end: 16, bottom: 28, start: 48 };

/** The ids of the hidden series of a state. */
function hiddenOf(state: ChartState): string[] {
    return state.series
        .filter((entry) => entry.hidden)
        .map((entry) => entry.id);
}

function applyViewport(model: ChartModel, viewport: Viewport): void {
    const current = model.get("viewport");
    for (const [axisId, range] of Object.entries(viewport)) {
        const now = current[axisId];
        if (!now || now[0] !== range[0] || now[1] !== range[1]) {
            model.run("viewport.zoom", { axisId, domain: range });
        }
    }
    for (const axisId of Object.keys(current)) {
        if (!(axisId in viewport)) model.run("viewport.reset", { axisId });
    }
}

function applyHidden(model: ChartModel, hidden: readonly string[]): void {
    for (const entry of model.get("chart-state").series) {
        const wanted = hidden.includes(entry.id);
        if (wanted !== entry.hidden) {
            model.run(wanted ? "series.hide" : "series.show", {
                seriesId: entry.id,
            });
        }
    }
}

function applySelection(
    model: ChartModel,
    selection: readonly PointRef[],
): void {
    const current = model.get("selection");
    const same =
        current.length === selection.length &&
        current.every(
            (point, i) =>
                point.seriesId === selection[i]?.seriesId &&
                point.index === selection[i]?.index,
        );
    if (!same) model.run("selection.set", { points: [...selection] });
}

function applyBrush(model: ChartModel, brush: Brush | null): void {
    const current = model.get("brush");
    if (!brush) {
        if (current) model.run("brush.clear", {});
        return;
    }
    const same =
        current !== null &&
        current.ranges.length === brush.ranges.length &&
        current.ranges.every((entry, i) => {
            const wanted = brush.ranges[i];
            return (
                wanted !== undefined &&
                entry.axisId === wanted.axisId &&
                entry.range[0] === Math.min(...wanted.range) &&
                entry.range[1] === Math.max(...wanted.range)
            );
        });
    if (!same) {
        model.run("brush.set", {
            ranges: brush.ranges.map((entry) => ({
                axisId: entry.axisId,
                range: [entry.range[0], entry.range[1]] as const,
            })),
        });
    }
}

function applyFocusedPoint(model: ChartModel, point: PointRef | null): void {
    const current = model.get("focused-point");
    if (!point) {
        if (current) model.run("point.blur", {});
        return;
    }
    if (current?.seriesId !== point.seriesId || current.index !== point.index) {
        model.run("point.focus", {
            seriesId: point.seriesId,
            index: point.index,
        });
    }
}

function applyAnnotations(
    model: ChartModel,
    annotations: readonly Annotation[],
): void {
    const commands = restoreCommands(model.get("chart-state"), {
        annotations,
    });
    if (commands.length > 0) model.run("batch", { commands });
}

export const chartRoot = {
    /**
     * The model a root creates for a document: an axis' full domain is the layout's extent when
     * it has one, else the data's; the `defaults` seed it before anything listens.
     */
    createModel<T extends ChartTypes>(
        chart: ChartDocument<T>,
        options: ChartRootModelOptions<T>,
    ): ChartModel<T> {
        const { layout, navigation, defaults } = options;
        const data = options.data as ChartData;
        const ofData = dataExtentOf(data);
        const model = createChartModel(chart as ChartDocument, {
            data,
            ...(navigation ? { navigation } : {}),
            extentOf: (axisId, state) =>
                layout?.extent?.(axisId, state, data) ?? ofData(axisId, state),
        });
        if (defaults) {
            const { focusedPoint: _focus, ...seeds } =
                defaults as ChartRootControlled;
            chartRoot.apply(model, seeds);
        }
        return model as unknown as ChartModel<T>;
    },

    /**
     * The engine a root creates over its model: laid out at once (insets and direction: no
     * effect runs on a server), measured at the size of the engine it replaces or else at the
     * initial size, and, over the same model, hovered where the last one was (a gesture option
     * that changed is no reason for the tooltip to go).
     */
    createEngine<T extends ChartTypes>(
        options: ChartRootEngineOptions<T>,
    ): ChartEngine<T> {
        const {
            insets,
            direction,
            initialSize,
            previous,
            brushAxisIds,
            dragAction,
            touchAction,
            layout,
            announceData,
            keymap,
            ...rest
        } = options;
        const engine = createChartEngine<T>({
            ...rest,
            ...(brushAxisIds ? { brushAxisIds } : {}),
            ...(dragAction ? { dragAction } : {}),
            ...(touchAction ? { touchAction } : {}),
            ...(layout ? { layout } : {}),
            ...(announceData !== undefined ? { announceData } : {}),
            ...(keymap ? { keymap } : {}),
        });
        engine.adapter.setLayout({ insets, direction });
        const last = previous?.engine.get("view");
        if (last && (last.width > 0 || last.height > 0)) {
            engine.run("measure", { width: last.width, height: last.height });
        } else if (initialSize) engine.run("measure", initialSize);
        const hover =
            previous && previous.model === options.model
                ? previous.engine.get("hover")
                : null;
        if (hover) engine.run("hover-at", { x: hover.x, y: hover.y });
        return engine;
    },

    /**
     * Brings each controlled value given to the model, by the command a user would run, when it
     * differs from the model's (a value left `undefined` is not controlled). Semi-controlled: a
     * gesture commits first, and the app's next value wins.
     */
    apply<T extends ChartTypes>(
        model: ChartModel<T>,
        values: ChartRootControlled<T>,
    ): void {
        const erased = model as unknown as ChartModel;
        const {
            viewport,
            hiddenSeries,
            selection,
            brush,
            focusedPoint,
            annotations,
        } = values as ChartRootControlled;
        // first: a selection or a brush may stand on what an annotation's extent widens
        if (annotations) applyAnnotations(erased, annotations);
        if (viewport) applyViewport(erased, viewport);
        if (hiddenSeries) applyHidden(erased, hiddenSeries);
        if (selection) applySelection(erased, selection);
        if (brush !== undefined) applyBrush(erased, brush);
        if (focusedPoint !== undefined) applyFocusedPoint(erased, focusedPoint);
    },

    /** What a commit changed among the values a root reports. */
    changes<T extends ChartTypes>(
        event: CommandEvent<T>,
        model: ChartModel<T>,
    ): ChartRootChanges<T> {
        const { before, after } = event as unknown as CommandEvent;
        const changes: {
            -readonly [K in keyof ChartRootChanges]: ChartRootChanges[K];
        } = {};
        if (before.viewport !== after.viewport)
            changes.viewport = after.viewport;
        if (before.series !== after.series) {
            const hidden = hiddenOf(after);
            if (hiddenOf(before).join() !== hidden.join()) {
                changes.hiddenSeries = hidden;
            }
        }
        if (before.selection !== after.selection) {
            changes.selection = after.selection;
        }
        if (before.brush !== after.brush) changes.brush = after.brush;
        if (before.focusedPoint !== after.focusedPoint) {
            changes.focusedPoint = after.focusedPoint;
        }
        if (
            before.focusedPoint !== after.focusedPoint ||
            before.focusedSeriesId !== after.focusedSeriesId
        ) {
            changes.focus = (model as unknown as ChartModel).get("focus");
        }
        return changes as ChartRootChanges<T>;
    },

    /**
     * The space a root keeps around its plot: the sides given, the others at their default
     * (none for a document or a model; for a chart made from rows, room for one line of tick
     * labels under the plot and for a value axis' at its start).
     */
    insets(given: Partial<Insets> | undefined, fromRows: boolean): Insets {
        const room = fromRows ? ROWS_INSETS : NO_INSETS;
        return {
            top: given?.top ?? room.top,
            bottom: given?.bottom ?? room.bottom,
            start: given?.start ?? room.start,
            end: given?.end ?? room.end,
        };
    },

    /**
     * The size a root is computed for before it is measured: the `initialSize`, else a `width`
     * and a `height` in pixels, else a `width` in pixels and an `aspect`.
     */
    initialSize(sizing: ChartRootSizing): Size | undefined {
        const { initialSize, width, height, aspect } = sizing;
        if (initialSize) return initialSize;
        if (typeof width === "number" && typeof height === "number") {
            return { width, height };
        }
        if (typeof width === "number" && aspect !== undefined && aspect > 0) {
            return { width, height: width / aspect };
        }
        return undefined;
    },

    /**
     * What a root holds now, from what it held (`last`): its rows' table and inferred chart
     * (`chartSource.next`), its own store when given none, and the model and the engine, made
     * again only for a change of what they are made from. A model is made from the `model`, else
     * the document's content (another object with the same content is the same chart), the store,
     * the layout and the navigation; an engine from the model and the gesture options. Making
     * them has no effect outside them (an engine subscribes to nothing until something reads it),
     * so a render a framework throws away leaves nothing behind.
     */
    next<T extends ChartTypes>(
        input: ChartRootInput<T>,
        last: ChartRootHeld<T> | undefined,
    ): ChartRootHeld<T> {
        const given = input as unknown as ChartRootInput;
        const previous = last as unknown as ChartRootHeld | undefined;
        const was = previous ? bases.get(previous) : undefined;
        const givenModel = given.model;
        const givenDocument = given.document;

        // The few-lines path: a table of the app's rows, and the chart inferred from it.
        const rowsInput = given.table ?? given.rows ?? given.columns;
        const fromRows =
            rowsInput !== undefined &&
            !givenModel &&
            givenDocument === undefined;
        let tableFrom = was?.tableFrom;
        let table = was?.table;
        let source: ChartSource | undefined;
        if (fromRows) {
            if (!table || tableFrom !== rowsInput) {
                tableFrom = rowsInput;
                table =
                    given.table ??
                    createDataTable(rowsInput as readonly object[]);
            }
            source = chartSource.next(
                {
                    table,
                    series: given.series,
                    axes: given.axes,
                    timeZone: given.timeZone,
                    extents: given.extents,
                },
                previous?.source,
            );
        }
        let ownData = was?.ownData;
        if (!source && !given.data) ownData ??= createChartData();
        const data = (source?.data ?? given.data ?? ownData) as ChartData;

        const sides = chartRoot.insets(given.insets, fromRows);
        const insets =
            previous && sameInsets(previous.insets, sides)
                ? previous.insets
                : sides;
        const issues = source?.issues ?? NO_ISSUES;
        // the rows' fields, and the axis ids the document gave (not the ones the model made up)
        const namedBy = givenModel ? undefined : (source ?? givenDocument);
        const names =
            previous && was?.namesOf === namedBy
                ? previous.names
                : chartDataTable.names(
                      givenModel
                          ? undefined
                          : (source?.document ?? givenDocument),
                      source,
                  );

        // a document is another chart when it is another object with another content: the
        // content is compared once per object, never for the same object as before
        let documentJson = was?.documentJson;
        if (source) documentJson = FROM_ROWS;
        else if (!givenModel && (!was || givenDocument !== was.document)) {
            documentJson = JSON.stringify(givenDocument ?? EMPTY_DOCUMENT);
        }
        const { layout, navigation } = given;
        const modelKey = [
            givenModel,
            givenModel ? undefined : documentJson,
            data,
            layout,
            givenModel ? undefined : (navigation?.wrap ?? false),
            givenModel ? undefined : (navigation?.remember ?? false),
        ];
        const engineKey = [
            given.zoomAxisId,
            given.brushAxisIds?.join("\u0000"),
            given.dragAction,
            given.touchAction,
            given.keymap,
        ];
        const sameModel = was !== undefined && sameKey(was.modelKey, modelKey);
        let chart = previous?.chart;
        if (!chart || !sameModel || !sameKey(was?.engineKey ?? [], engineKey)) {
            const made = given.made();
            const model =
                sameModel && chart
                    ? chart.model
                    : (givenModel ??
                      chartRoot.createModel(
                          source?.document ?? givenDocument ?? EMPTY_DOCUMENT,
                          {
                              data,
                              layout,
                              navigation,
                              defaults: made.defaults,
                          },
                      ));
            const engine = chartRoot.createEngine({
                model,
                data,
                host: made.host,
                zoomAxisId: given.zoomAxisId,
                brushAxisIds: given.brushAxisIds,
                dragAction: given.dragAction,
                touchAction: given.touchAction,
                layout,
                announceData: made.announceData,
                keymap: given.keymap,
                insets,
                direction: made.direction ?? "ltr",
                initialSize: chartRoot.initialSize(made),
                previous: chart,
            });
            chart = { model, engine, data };
        }
        if (
            previous &&
            chart === previous.chart &&
            source === previous.source &&
            insets === previous.insets &&
            names === previous.names &&
            fromRows === previous.fromRows &&
            was !== undefined &&
            was.document === givenDocument &&
            was.tableFrom === tableFrom
        ) {
            return last as ChartRootHeld<T>;
        }
        const held: ChartRootHeld = {
            chart,
            fromRows,
            source,
            insets,
            issues,
            names,
        };
        bases.set(held, {
            modelKey,
            engineKey,
            document: givenDocument,
            documentJson,
            tableFrom,
            table,
            ownData,
            namesOf: namedBy,
        });
        return held as unknown as ChartRootHeld<T>;
    },
};
