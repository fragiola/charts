// A chart's summary as data: what an app writes its own description from (the paragraph the
// plot's `aria-describedby` points at). Counts, kinds and extents; never a sentence (AGENTS.md
// rule 4).
import type { ChartData } from "../data/create-chart-data.ts";
import type {
    Annotation,
    ChartState,
    ChartTypes,
    ScaleKind,
    SeriesKind,
} from "../model/chart-types.ts";
import type { Range } from "../scale/range.ts";

/** One series of the summary. */
export interface SeriesSummary<T extends ChartTypes = ChartTypes> {
    readonly seriesId: T["seriesId"];
    readonly kind: SeriesKind;
    readonly xAxisId: T["axisId"];
    readonly yAxisId: T["axisId"];
    readonly hidden: boolean;
    /** the stack it piles in, when it has one */
    readonly stack?: string;
    /** how many points it has (0 for a series with no data) */
    readonly points: number;
    /** the extents of its stored x and y values, gaps left out; null: it has no value */
    readonly x: Range | null;
    readonly y: Range | null;
}

/** One axis of the summary. */
export interface AxisSummary<T extends ChartTypes = ChartTypes> {
    readonly axisId: T["axisId"];
    readonly dimension: "x" | "y";
    readonly scale: ScaleKind;
    /** a band axis' categories */
    readonly categories?: readonly string[];
    /** the extent of the values the shown series have on this axis; null: none */
    readonly extent: Range | null;
}

/** What a chart holds, for the app's own summary. */
export interface ChartSummary<T extends ChartTypes = ChartTypes> {
    /** every series, in the document's order */
    readonly series: readonly SeriesSummary<T>[];
    /** how many series are shown (not hidden) */
    readonly shown: number;
    /** the points of the shown series, together */
    readonly points: number;
    /** the kinds of the shown series, each once, in order of first appearance */
    readonly kinds: readonly SeriesKind[];
    readonly axes: readonly AxisSummary<T>[];
    /** the annotations, in the document's order (empty: none): their ids name the app's words */
    readonly annotations: readonly Annotation<T>[];
}

function widen(extent: Range | null, range: Range | null): Range | null {
    if (!range) return extent;
    return extent
        ? [Math.min(extent[0], range[0]), Math.max(extent[1], range[1])]
        : range;
}

/** The summary of a chart's state and data. */
export function chartSummary<T extends ChartTypes = ChartTypes>(
    state: ChartState<T>,
    data: ChartData<T>,
): ChartSummary<T> {
    const extents = new Map<string, Range | null>();
    const kinds: SeriesKind[] = [];
    let shown = 0;
    let points = 0;
    const series = state.series.map((entry): SeriesSummary<T> => {
        const stored = data.get(entry.id);
        const x = stored?.extent?.x ?? null;
        const y = stored?.extent?.y ?? null;
        if (!entry.hidden) {
            shown++;
            points += stored?.length ?? 0;
            if (!kinds.includes(entry.kind)) kinds.push(entry.kind);
            extents.set(
                entry.xAxisId,
                widen(extents.get(entry.xAxisId) ?? null, x),
            );
            extents.set(
                entry.yAxisId,
                widen(extents.get(entry.yAxisId) ?? null, y),
            );
        }
        return Object.freeze({
            seriesId: entry.id,
            kind: entry.kind,
            xAxisId: entry.xAxisId,
            yAxisId: entry.yAxisId,
            hidden: entry.hidden,
            ...(entry.stack !== undefined ? { stack: entry.stack } : {}),
            points: stored?.length ?? 0,
            x,
            y,
        });
    });
    return Object.freeze({
        series: Object.freeze(series),
        shown,
        points,
        kinds: Object.freeze(kinds),
        axes: Object.freeze(
            state.axes.map((axis) =>
                Object.freeze({
                    axisId: axis.id,
                    dimension: axis.dimension,
                    scale: axis.scale,
                    ...(axis.categories ? { categories: axis.categories } : {}),
                    extent: extents.get(axis.id) ?? null,
                }),
            ),
        ),
        annotations: state.annotations ?? Object.freeze([]),
    });
}
