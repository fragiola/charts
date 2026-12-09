// What the engines of one model know of the heads their series dropped: how many points had left
// each series' head when its references were last moved (`points.shift`). Several engines may
// show one model: the first to hear of a drop moves them. A series the store deletes leaves it.
import type { ChartModel } from "../model/create-chart-model.ts";

/** A series' head as its references were last moved: its stored series and its first point. */
export interface PointShift {
    readonly lineage: object;
    readonly first: number;
}

const shifts = new WeakMap<ChartModel, Map<string, PointShift>>();

/** The shifts of a model's series, by series id (made on first use). */
export function pointShiftsOf(model: ChartModel): Map<string, PointShift> {
    let known = shifts.get(model);
    if (!known) {
        known = new Map();
        shifts.set(model, known);
    }
    return known;
}
