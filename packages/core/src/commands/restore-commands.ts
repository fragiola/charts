import type {
    Annotation,
    Brush,
    ChartState,
    ChartTypes,
    PointRef,
    Viewport,
} from "../model/chart-types.ts";
import type { Range } from "../scale/range.ts";
import type { BatchEntry } from "./command-types.ts";

/**
 * The interaction state an app saves, shares or rewinds: what an undo step, a URL or a stored
 * view holds. A field left out is left as it is. A `ChartState` is one (without `hidden`).
 */
export interface ChartInteraction<T extends ChartTypes = ChartTypes> {
    readonly viewport?: Viewport;
    readonly brush?: Brush<T> | null;
    readonly selection?: readonly PointRef<T>[];
    /** the zoomed axes that follow their extent's end (a live feed); every other one does not */
    readonly follow?: readonly T["axisId"][];
    /** the ids of the hidden series; every other series is shown */
    readonly hidden?: readonly T["seriesId"][];
    /**
     * the annotations, in order (`[]`: none). A `ChartState` without any has none of this field:
     * an undo step that should bring them back writes `state.annotations ?? []`
     */
    readonly annotations?: readonly Annotation<T>[];
}

const sameRange = (a: Range | undefined, b: Range | undefined) =>
    a !== undefined && b !== undefined && a[0] === b[0] && a[1] === b[1];

const sameBrush = (a: Brush | null, b: Brush | null) =>
    a === b ||
    (a !== null &&
        b !== null &&
        a.ranges.length === b.ranges.length &&
        a.ranges.every(
            (range, i) =>
                range.axisId === b.ranges[i]?.axisId &&
                sameRange(range.range, b.ranges[i]?.range),
        ));

const samePoints = (a: readonly PointRef[], b: readonly PointRef[]) =>
    a.length === b.length &&
    a.every(
        (point, i) =>
            point.seriesId === b[i]?.seriesId && point.index === b[i]?.index,
    );

/**
 * The commands that take `state` to `target`, in an order that applies (series are shown before
 * their points are selected and annotated, and hidden after; `viewport.follow` after the zooms, which may
 * change it); empty when it is there already. The app runs
 * them as one step (`model.run("batch", { commands })`) or sends them as JSON (`dispatch`): an
 * undo stack and a URL restore through commands, so middleware and listeners see them. What
 * counts as a step, and where it is kept, stays the app's.
 */
export function restoreCommands<T extends ChartTypes = ChartTypes>(
    state: ChartState<T>,
    target: ChartInteraction<T>,
): BatchEntry<T>[] {
    const from = state as ChartState;
    const to = target as ChartInteraction;
    const commands: BatchEntry[] = [];
    const hide: BatchEntry[] = [];
    if (to.hidden) {
        for (const series of from.series) {
            const hidden = to.hidden.includes(series.id);
            if (hidden === series.hidden) continue;
            const payload = { seriesId: series.id };
            if (hidden) hide.push({ command: "series.hide", payload });
            else commands.push({ command: "series.show", payload });
        }
    }
    if (to.viewport) {
        for (const [axisId, domain] of Object.entries(to.viewport)) {
            if (!sameRange(from.viewport[axisId], domain)) {
                commands.push({
                    command: "viewport.zoom",
                    payload: { axisId, domain },
                });
            }
        }
        for (const axisId of Object.keys(from.viewport)) {
            if (!(axisId in to.viewport)) {
                commands.push({
                    command: "viewport.reset",
                    payload: { axisId },
                });
            }
        }
    }
    if (to.follow) {
        const zoomed = to.viewport ?? from.viewport;
        const following = from.follow ?? [];
        for (const axisId of Object.keys(zoomed)) {
            const follow = to.follow.includes(axisId);
            // a zoom in this batch may start or stop following: said again after it
            const rezoomed = commands.some(
                (entry) =>
                    entry.command === "viewport.zoom" &&
                    entry.payload.axisId === axisId,
            );
            if (rezoomed || follow !== following.includes(axisId)) {
                commands.push({
                    command: "viewport.follow",
                    payload: { axisId, follow },
                });
            }
        }
    }
    if (to.brush !== undefined && !sameBrush(from.brush, to.brush)) {
        commands.push(
            to.brush
                ? { command: "brush.set", payload: to.brush }
                : { command: "brush.clear" },
        );
    }
    if (to.selection && !samePoints(from.selection, to.selection)) {
        commands.push({
            command: "selection.set",
            payload: { points: to.selection },
        });
    }
    if (to.annotations)
        commands.push(...annotationCommands(from, to.annotations));
    return [...commands, ...hide] as BatchEntry<T>[];
}

/**
 * The annotation commands from `state`'s to `target`: the changed ones set in place when the
 * ids are the same in the same order, else all removed and the target's added in order.
 */
function annotationCommands(
    state: ChartState,
    target: readonly Annotation[],
): BatchEntry[] {
    const current = state.annotations ?? [];
    const same = (a: Annotation, b: Annotation | undefined) =>
        JSON.stringify(a) === JSON.stringify(b);
    if (
        current.length === target.length &&
        current.every((entry, i) => entry.id === target[i]?.id)
    ) {
        return target
            .filter((entry, i) => !same(entry, current[i]))
            .map((annotation) => ({
                command: "annotation.set",
                payload: { annotation },
            }));
    }
    return [
        ...current.map(
            (entry): BatchEntry => ({
                command: "annotation.remove",
                payload: { annotationId: entry.id },
            }),
        ),
        ...target.map(
            (annotation): BatchEntry => ({
                command: "annotation.add",
                payload: { annotation },
            }),
        ),
    ];
}
