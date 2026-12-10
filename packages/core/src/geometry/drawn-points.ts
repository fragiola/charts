// The points a series draws as elements, for the points parts of every adapter (Epic #43: moved
// from packages/react's `Chart.Points` and `Chart.SelectedPoints`).
import type { ChartData } from "../data/create-chart-data.ts";
import { SIZE_FIELD } from "../data/size-column.ts";
import type { ChartView, SeriesView } from "../engine/engine-types.ts";
import { pointPixels } from "../engine/point-pixels.ts";
import type { ChartTypes, PointRef } from "../model/chart-types.ts";

/** A drawn point: its series, its index in the series' data, its values and its pixels. */
export interface ChartPointDatum<T extends ChartTypes = ChartTypes> {
    readonly seriesId: T["seriesId"];
    readonly index: number;
    readonly x: number;
    readonly y: number;
    readonly px: number;
    readonly py: number;
    /**
     * a sized scatter's point (a bubble, `fields.size`): its radius in CSS pixels on the chart's
     * size scale (what `Chart.Point` draws by default), and its size
     */
    readonly r?: number;
    readonly size?: number;
}

/**
 * A series' drawn points, one each: none while the series is downsampled (more points than
 * pixels) or draws more than `max` points (a mark per point would be the DOM the downsampling
 * avoids: a canvas' job). A missing value (`NaN`) has no place and draws no point. `end`:
 * `"value"` (default) the points where their values are; `"base"` where each mark starts (a
 * rule's base end: a dumbbell's other head; a ranged area's lower edge), the same points (`x`
 * and `y` are their values), none for a series whose marks have no base of their own. A sized
 * scatter's points carry their radius and size (`r`, `size`); one whose size draws no point (0,
 * below 0, missing) is left out.
 */
export function drawnPoints<T extends ChartTypes = ChartTypes>(
    view: SeriesView<T>,
    data: ChartData<T>,
    max: number,
    end: "value" | "base" = "value",
): ChartPointDatum<T>[] {
    const stored = data.get(view.seriesId);
    if (!stored || view.downsampled || view.length > max) return [];
    const base = end === "base";
    // a mark's base end, drawn point for point (a stacked or ranged area's lower edge, a rule's);
    // a horizontal area's flat base (its points at zero, no base line of its own) has none
    if (
        base &&
        (view.baseLength !== view.length ||
            (view.kind === "area" && view.baseLine === ""))
    )
        return [];
    const pixels = base ? view.base : view.points;
    const radii = view.sizeRange ? view.radii : undefined;
    const sizes = stored.fields?.[SIZE_FIELD];
    const list: ChartPointDatum<T>[] = [];
    for (let i = 0; i < view.length; i++) {
        const index = view.start + i;
        const px = pixels[i * 2] as number;
        const py = pixels[i * 2 + 1] as number;
        if (!Number.isFinite(px) || !Number.isFinite(py)) continue;
        const r = radii?.[i];
        if (r !== undefined && !(r > 0)) continue;
        list.push({
            seriesId: view.seriesId,
            index,
            x: stored.x[index] as number,
            y: stored.y[index] as number,
            px,
            py,
            ...(r !== undefined ? { r, size: sizes?.[index] as number } : {}),
        });
    }
    return list;
}

/**
 * The selected points' values and pixels, from the view's scales, wherever their series is drawn;
 * a point of a hidden series, or past its data's end, is left out.
 */
export function selectedPoints<T extends ChartTypes = ChartTypes>(
    selection: readonly PointRef<T>[],
    view: ChartView<T>,
    data: ChartData<T>,
): ChartPointDatum<T>[] {
    const list: ChartPointDatum<T>[] = [];
    for (const ref of selection) {
        const series = view.series.find(
            (entry) => entry.seriesId === ref.seriesId,
        );
        const stored = data.get(ref.seriesId);
        if (!series || !stored || ref.index >= stored.length) continue;
        const pixels = pointPixels(
            view as unknown as ChartView,
            { id: series.seriesId, ...series },
            stored,
            ref.index,
        );
        if (!pixels) continue;
        const r = series.sizeRange ? series.radii?.[ref.index] : undefined;
        if (r !== undefined && !(r > 0)) continue;
        list.push({
            seriesId: ref.seriesId,
            index: ref.index,
            x: stored.x[ref.index] as number,
            y: stored.y[ref.index] as number,
            px: pixels.px,
            py: pixels.py,
            ...(r !== undefined
                ? {
                      r,
                      size: stored.fields?.[SIZE_FIELD]?.[ref.index] as number,
                  }
                : {}),
        });
    }
    return list;
}
