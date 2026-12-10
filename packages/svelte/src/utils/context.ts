// The contexts of the chart parts (`setContext` / `getContext` with symbol keys). Every value is an
// object of getters over the root's `$state.raw` fields and counters: the model's frozen state
// never becomes a deep proxy, and a part reads the chart through the root's counters into a
// `$derived` that keeps its last object while equal (`runes/internal.svelte.ts`).
import type {
    AxisView,
    ChartData,
    ChartEngine,
    ChartModel,
    ChartTableNames,
    ChartTypes,
    EngineChange,
    SeriesView,
} from "@fragiola/charts";
import { getContext, hasContext, setContext } from "svelte";

/** What every part of a chart reaches: the model, the engine, the data. */
export interface ChartContextValue<T extends ChartTypes = ChartTypes> {
    readonly model: ChartModel<T>;
    readonly engine: ChartEngine<T>;
    readonly data: ChartData<T>;
}

/** What a tick formatter is given beside the axis. */
export interface ChartTickFormatOptions {
    /** a band axis' categories, from its descriptor: a band tick's label is its category */
    readonly categories?: readonly string[];
}

/**
 * Formats an axis' ticks: one entry per tick of `axis.ticks`, in order, each with its label as
 * lines.
 */
export type ChartTickFormatter<T extends ChartTypes = ChartTypes> = (
    axis: AxisView<T>,
    options: ChartTickFormatOptions,
) => readonly { readonly lines: readonly string[] }[];

/**
 * What the default parts write values with: the ticks of a `Chart.Axis` with no children, and the
 * values of a `Chart.Tooltip` with none. The main entry formats nothing itself: an app passes a
 * formatter of its own.
 */
export interface ChartFormat<T extends ChartTypes = ChartTypes> {
    /** the labels of an axis' ticks: one entry per tick of `axis.ticks`, each as lines */
    readonly ticks: ChartTickFormatter<T>;
    /** one value of an axis as text (a band axis: its category) */
    readonly value: (
        axis: AxisView<T>,
        value: number,
        options: ChartTickFormatOptions,
    ) => string;
}

/** @internal What changes: the engine's kinds of change, a model commit, a data change. */
export type ChartChange = EngineChange | "model" | "data";

/** @internal What a `Chart.Root` gives every part below it: reactive getters. */
export interface ChartInternal {
    /** the chart now: another object when the root makes another model or engine */
    readonly chart: ChartContextValue;
    /** a counter per kind of change, bumped by the root's one subscription */
    readonly ticks: { readonly [K in ChartChange]: number };
    /** the root's `format` */
    readonly format: ChartFormat | undefined;
    /** the app's own names, for the parts that label a column with them (`chartDataTable.names`) */
    readonly names: ChartTableNames | null;
    /** the root's element and the painters mounted in it, for `useChartExport` (`/export`) */
    readonly exports: ChartExportRegistry;
}

/** @internal A canvas of the chart and the painter that draws it (`ExportPainter` of `/export`). */
export interface MountedPainter {
    readonly canvas: Element;
    readonly painter: { snapshot(): Promise<ImageBitmap> };
}

/** @internal A root's element and the painters mounted in it now, one list per root. */
export interface ChartExportRegistry {
    readonly element: { current: Element | null };
    readonly painters: Set<MountedPainter>;
}

const CHART = Symbol("Chart");
const SERIES = Symbol("ChartSeries");
const PLOT_CLIP = Symbol("ChartPlotClip");

export function setChartInternal(value: ChartInternal): void {
    setContext(CHART, value);
}

/** The enclosing `Chart.Root`'s, or none outside one (a rune that works without it). */
export function findChartInternal(): ChartInternal | undefined {
    return hasContext(CHART) ? getContext<ChartInternal>(CHART) : undefined;
}

/** The enclosing `Chart.Root`'s; throws outside one (a wiring mistake, not bad input). */
export function useChartInternal(): ChartInternal {
    const internal = findChartInternal();
    if (!internal) {
        throw new Error("A chart part must be inside <Chart.Root>");
    }
    return internal;
}

/** @internal The series a part inside `Chart.Series` draws: a getter. */
export interface SeriesContextValue {
    readonly series: SeriesView;
}

export function setSeriesContext(value: SeriesContextValue): void {
    setContext(SERIES, value);
}

/** The enclosing `Chart.Series` call's series, or none. */
export function findSeriesContext(): SeriesContextValue | undefined {
    return hasContext(SERIES)
        ? getContext<SeriesContextValue>(SERIES)
        : undefined;
}

/** The id of the clip path of the enclosing `Chart.Plot` or `Chart.Layer`. */
export function setPlotClip(id: string): void {
    setContext(PLOT_CLIP, id);
}

export function findPlotClip(): string | undefined {
    return hasContext(PLOT_CLIP) ? getContext<string>(PLOT_CLIP) : undefined;
}
