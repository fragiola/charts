// The stacks of a chart: which series pile on which, from the descriptors, and their layers from
// the data store's columns (`stackSeries`). A stack is the line, area or bar series that share
// their two axes and a `stack` name (bars on a band axis whose `barMode` is `"stacked"` share
// one without naming it); its offset and order are its value axis'. Lines and areas pile
// together, bars among themselves. A stack is aligned by index: its series share their x.
//
// Layers are made once per stored columns, offset and order, and kept by data store: the view
// and the axes' extents read the same ones, and a zoom or a pan reads none again.
import type { ChartData, StoredSeries } from "../data/create-chart-data.ts";
import { barOrientation } from "../model/bar-orientation.ts";
import type {
    AxisDescriptor,
    ChartState,
    SeriesDescriptor,
} from "../model/chart-types.ts";
import type { Range } from "../scale/range.ts";
import {
    type StackedColumn,
    type StackOffset,
    type StackOrder,
    stackSeries,
} from "./stack-series.ts";

/** One stack: its series, bottom first in document order, and each one's layer. */
export interface SeriesStack {
    /** the axis the layers are measured on */
    readonly valueAxisId: string;
    readonly seriesIds: readonly string[];
    readonly columns: readonly StackedColumn[];
    /** the lowest start and the highest end of every layer; undefined when it has no value */
    readonly extent: Range | undefined;
}

/** The stacks of a chart, and each stacked series' own layer. */
export interface SeriesStacks {
    readonly stacks: readonly SeriesStack[];
    readonly bySeries: ReadonlyMap<string, StackedColumn>;
}

/**
 * The stack a series piles in, by name, or undefined when it does not stack: its `stack`, or
 * the unnamed stack of a bar whose band axis is `barMode: "stacked"`.
 */
export function stackNameOf(
    series: SeriesDescriptor,
    axes: readonly AxisDescriptor[],
): string | undefined {
    if (
        series.kind !== "bar" &&
        series.kind !== "line" &&
        series.kind !== "area"
    )
        return undefined;
    if (series.stack !== undefined) return series.stack;
    if (series.kind !== "bar") return undefined;
    const bandId =
        barOrientation(series, axes) === "horizontal"
            ? series.yAxisId
            : series.xAxisId;
    return axes.find((axis) => axis.id === bandId)?.barMode === "stacked"
        ? ""
        : undefined;
}

/** The axis a series' values are measured on: x for a horizontal bar, else y. */
export function valueAxisIdOf(
    series: SeriesDescriptor,
    axes: readonly AxisDescriptor[],
): string {
    return series.kind === "bar" &&
        barOrientation(series, axes) === "horizontal"
        ? series.xAxisId
        : series.yAxisId;
}

interface Entry {
    readonly key: readonly unknown[];
    readonly stack: SeriesStack;
}

interface Cache {
    /** by stack and by "every series" or "the visible ones" */
    readonly entries: Map<string, Entry>;
    readonly last: {
        [scope: string]:
            | {
                  series: ChartState["series"];
                  axes: ChartState["axes"];
                  revision: number;
                  result: SeriesStacks;
              }
            | undefined;
    };
}

const caches = new WeakMap<ChartData, Cache>();

const sameKey = (a: readonly unknown[], b: readonly unknown[]) =>
    a.length === b.length &&
    a.every((value, index) => Object.is(value, b[index]));

function extentOf(columns: readonly StackedColumn[]): Range | undefined {
    let low = Number.POSITIVE_INFINITY;
    let high = Number.NEGATIVE_INFINITY;
    for (const { y0, y1 } of columns) {
        for (let i = 0; i < y0.length; i++) {
            const a = y0[i] as number;
            const b = y1[i] as number;
            if (a < low) low = a;
            if (b < low) low = b;
            if (a > high) high = a;
            if (b > high) high = b;
        }
    }
    return low <= high ? [low, high] : undefined;
}

/**
 * The stacks of the chart's series (`visibleOnly`: the hidden ones left out, as drawn; else every
 * series, as the axes' extents count them, so hiding a series does not move its axis).
 */
export function seriesStacks(
    state: ChartState,
    data: ChartData,
    visibleOnly: boolean,
): SeriesStacks {
    let cache = caches.get(data);
    if (!cache) {
        cache = { entries: new Map(), last: {} };
        caches.set(data, cache);
    }
    const scope = visibleOnly ? "visible" : "all";
    const revision = data.revision();
    const last = cache.last[scope];
    if (
        last &&
        last.series === state.series &&
        last.axes === state.axes &&
        last.revision === revision
    ) {
        return last.result;
    }
    const members = new Map<string, SeriesDescriptor[]>();
    for (const series of state.series) {
        if (visibleOnly && series.hidden) continue;
        const name = stackNameOf(series, state.axes);
        if (name === undefined) continue;
        const id = [
            series.kind === "bar" ? "bar" : "line",
            series.xAxisId,
            series.yAxisId,
            name,
        ].join("\u0000");
        members.set(id, [...(members.get(id) ?? []), series]);
    }
    const stacks: SeriesStack[] = [];
    const bySeries = new Map<string, StackedColumn>();
    const used = new Set<string>();
    for (const [id, group] of members) {
        const first = group[0] as SeriesDescriptor;
        const horizontal =
            first.kind === "bar" &&
            barOrientation(first, state.axes) === "horizontal";
        const valueAxisId = horizontal ? first.xAxisId : first.yAxisId;
        const axis = state.axes.find((entry) => entry.id === valueAxisId);
        const offset: StackOffset = axis?.stackOffset ?? "diverging";
        const order: StackOrder = axis?.stackOrder ?? "series";
        const stored = group.map((series) => data.get(series.id));
        const key = [
            offset,
            order,
            horizontal,
            ...group.map((series) => series.id),
            ...stored,
        ];
        const slot = `${scope}\u0000${id}`;
        used.add(slot);
        // the other scope's layers when they are of the same series (nothing hidden)
        const other = `${visibleOnly ? "all" : "visible"}\u0000${id}`;
        let entry = [cache.entries.get(slot), cache.entries.get(other)].find(
            (known) => known && sameKey(known.key, key),
        );
        if (!entry) {
            const columns = stackSeries(
                stored.map(
                    (series: StoredSeries | undefined) =>
                        (horizontal ? series?.x : series?.y) ?? [],
                ),
                { offset, order },
            );
            entry = {
                key,
                stack: Object.freeze({
                    valueAxisId,
                    seriesIds: Object.freeze(group.map((series) => series.id)),
                    columns: Object.freeze(columns),
                    extent: extentOf(columns),
                }),
            };
        }
        cache.entries.set(slot, entry);
        stacks.push(entry.stack);
        group.forEach((series, index) => {
            bySeries.set(
                series.id,
                entry.stack.columns[index] as StackedColumn,
            );
        });
    }
    for (const slot of [...cache.entries.keys()]) {
        if (slot.startsWith(`${scope}\u0000`) && !used.has(slot))
            cache.entries.delete(slot);
    }
    const result: SeriesStacks = Object.freeze({
        stacks: Object.freeze(stacks),
        bySeries,
    });
    cache.last[scope] = {
        series: state.series,
        axes: state.axes,
        revision,
        result,
    };
    return result;
}
