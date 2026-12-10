// Undo and redo of a chart's viewport, brush, selection and annotations, as app code: copy it
// and change it freely. The packages ship no undo, because what counts as a step is the app's policy.
//
// It listens to the model's commits: a whole gesture (its transient steps, then its last commit)
// is one step, and a commit that moves none of the four (a hover, a focus, a hidden series) is
// none. Each step keeps the state it goes back to; undo and redo restore it with one `batch` of
// the library's `restoreCommands`, tagged so it is not recorded again.
import {
    type ChartInteraction,
    type ChartModel,
    type ChartState,
    restoreCommands,
} from "@fragiola/charts-angular";

/**
 * What a step rewinds: the viewport, the brush, the selection and the annotations (a state with
 * none has no `annotations`: `[]` says so, or a step back would leave the ones added since).
 */
const stepOf = (state: ChartState): ChartInteraction => ({
    viewport: state.viewport,
    brush: state.brush,
    selection: state.selection,
    annotations: state.annotations ?? [],
});

/** The meta of the commands undo and redo run. */
const UNDO_META = { source: "undo" } as const;

export interface UndoSnapshot {
    readonly canUndo: boolean;
    readonly canRedo: boolean;
    readonly steps: number;
}

export interface Undo {
    undo(): boolean;
    redo(): boolean;
    /** the same object until something changes (for `useSyncExternalStore`) */
    getSnapshot(): UndoSnapshot;
    subscribe(listener: () => void): () => void;
    destroy(): void;
}

const moved = (a: ChartState, b: ChartState) =>
    a.viewport !== b.viewport ||
    a.brush !== b.brush ||
    a.selection !== b.selection ||
    a.annotations !== b.annotations;

export function createUndo(model: ChartModel, limit = 100): Undo {
    const past: ChartInteraction[] = [];
    const future: ChartInteraction[] = [];
    const listeners = new Set<() => void>();
    /** the state before the gesture under way */
    let gestureStart: ChartState | null = null;
    let snapshot: UndoSnapshot = { canUndo: false, canRedo: false, steps: 0 };

    const changed = () => {
        snapshot = {
            canUndo: past.length > 0,
            canRedo: future.length > 0,
            steps: past.length,
        };
        for (const listener of listeners) listener();
    };

    const stop = model.subscribe((event) => {
        if (event.meta.source === UNDO_META.source) return;
        if (event.transient) {
            gestureStart ??= event.before;
            return;
        }
        const before = gestureStart ?? event.before;
        gestureStart = null;
        if (!moved(before, event.after)) return;
        past.push(stepOf(before));
        if (past.length > limit) past.shift();
        future.length = 0;
        changed();
    });

    /** Moves the model to the last step of `from`, keeping where it was on `to`. */
    const travel = (from: ChartInteraction[], to: ChartInteraction[]) => {
        const target = from.pop();
        if (!target) return false;
        const state = model.get("chart-state");
        to.push(stepOf(state));
        const commands = restoreCommands(state, target);
        if (commands.length > 0) {
            model.run("batch", { commands }, { meta: UNDO_META });
        }
        changed();
        return true;
    };

    return {
        undo: () => travel(past, future),
        redo: () => travel(future, past),
        getSnapshot: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        destroy() {
            stop();
            listeners.clear();
        },
    };
}
