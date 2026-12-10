import { computed, type Signal } from "@angular/core";
import type {
    BarOrientation,
    ChartTypes,
    Curve,
    SeriesView,
} from "@fragiola/charts";
import {
    type AttributeRecord,
    dataAttributes,
} from "../utils/bind-attributes.ts";
import { bindOnHost } from "../utils/bind-host.ts";
import { readValue, type ValueOrSignal } from "../utils/value-or-signal.ts";
import {
    type ChartInternal,
    injectChartInternal,
    modelValue,
    seriesView,
} from "./internal.ts";

/** A series part's state: the series as drawn, and whether a point of it is selected. */
export interface ChartSeriesState<T extends ChartTypes = ChartTypes> {
    readonly series: SeriesView<T>;
    readonly seriesId: T["seriesId"];
    /** its place among the document's series, from 1 (`data-series-index`) */
    readonly seriesIndex: number;
    readonly kind: SeriesView["kind"];
    /** how its line joins its points (`data-curve`) */
    readonly curve: Curve;
    /** it piles in a stack (`data-stacked`) */
    readonly stacked: boolean;
    /**
     * which way its bars or rules stand, or its line or area runs (`data-orientation` on a bar or
     * rule series, and on a horizontal line or area)
     */
    readonly orientation: BarOrientation;
    /** a point of this series is selected */
    readonly selected: boolean;
}

/** @internal A series' state and its `data-*`, binding nothing (call it in an injection context). */
export function chartSeries(
    internal: ChartInternal,
    given: () => SeriesView | undefined,
    part: string,
): { state: Signal<ChartSeriesState>; props: Signal<AttributeRecord> } {
    const view = seriesView(given, part);
    const selected = modelValue(internal, (state) =>
        state.selection.some((point) => point.seriesId === view().seriesId),
    );
    const state = computed((): ChartSeriesState => {
        const current = view();
        return {
            series: current,
            seriesId: current.seriesId,
            seriesIndex: current.index,
            kind: current.kind,
            curve: current.curve,
            stacked: current.stack !== undefined,
            orientation: current.orientation,
            selected: selected(),
        };
    });
    const props = computed(() => {
        const { series: current, stacked } = state();
        // a bar and a rule stand one way, and so does a line or an area that runs along y; a line
        // and an area follow a curve
        const stands =
            current.kind === "bar" ||
            current.kind === "rule" ||
            current.orientation === "horizontal";
        const traced = current.kind === "line" || current.kind === "area";
        return dataAttributes({
            "series-id": current.seriesId,
            "series-index": current.index,
            kind: current.kind,
            curve: traced ? current.curve : undefined,
            orientation: stands ? current.orientation : undefined,
            stacked,
            selected: selected(),
        });
    });
    return { state, props };
}

/**
 * The state of a series (the enclosing `[chartSeries]` item's, or the one given: a value, a signal
 * or a getter) and its props (its `data-*`), as signals; the props are bound on the host of the
 * directive or component it is called in.
 */
export function injectChartSeries<T extends ChartTypes = ChartTypes>(
    series?: ValueOrSignal<SeriesView<T> | undefined>,
): {
    state: Signal<ChartSeriesState<T>>;
    props: Signal<AttributeRecord>;
} {
    const part = chartSeries(
        injectChartInternal(),
        () =>
            series === undefined
                ? undefined
                : (readValue(series) as SeriesView | undefined),
        "injectChartSeries",
    );
    bindOnHost(part.props);
    return part as unknown as {
        state: Signal<ChartSeriesState<T>>;
        props: Signal<AttributeRecord>;
    };
}
