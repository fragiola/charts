// The rules a root (`Chart.Root`, in every adapter) follows to make and keep its chart: the
// model it creates (with the uncontrolled seeds), the engine it creates over it (its layout, and
// the size and hover of the engine it replaces), the controlled values it brings to the model by
// commands, and what a commit changed for its change callbacks. Moved from packages/react's root
// (Epic #43), so the adapters render and wire only.
import type { ChartData } from "../data/create-chart-data.ts";
import { dataExtentOf } from "../data/data-extent-of.ts";
import type { Direction } from "../geometry/inline-range.ts";
import type { ChartLayout } from "../marks/chart-layout.ts";
import type {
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
import {
    type ChartEngine,
    type ChartEngineOptions,
    createChartEngine,
} from "./chart-engine.ts";
import type { Size } from "./chart-host.ts";
import type { Insets } from "./engine-types.ts";

/**
 * The values a root controls (each one given is brought to the model when it differs from the
 * model's) or seeds a model it creates with (`viewport`, `hiddenSeries`, `selection`, `brush`).
 */
export interface ChartRootControlled<T extends ChartTypes = ChartTypes> {
    readonly viewport?: Viewport | undefined;
    readonly hiddenSeries?: readonly T["seriesId"][] | undefined;
    readonly selection?: readonly PointRef<T>[] | undefined;
    /** `null`: no brush (`brush.clear`) */
    readonly brush?: Brush<T> | null | undefined;
    /** `null`: no focused point (`point.blur`) */
    readonly focusedPoint?: PointRef<T> | null | undefined;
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
        const { viewport, hiddenSeries, selection, brush, focusedPoint } =
            values as ChartRootControlled;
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
};
