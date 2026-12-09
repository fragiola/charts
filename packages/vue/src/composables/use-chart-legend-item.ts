import {
    type ChartTypes,
    type SeriesKind,
    stackNameOf,
} from "@fragiola/charts";
import {
    type ComputedRef,
    computed,
    type MaybeRefOrGetter,
    toValue,
} from "vue";
import { dataAttributes } from "../utils/render.ts";
import { useChartInternal, useModelValue } from "./internal.ts";

/** A legend item's state: the series, what it draws and whether it is hidden. */
export interface ChartLegendItemState<T extends ChartTypes = ChartTypes> {
    readonly seriesId: T["seriesId"];
    /** its place among the document's series, from 1 (`data-series-index`); 0: no such series */
    readonly seriesIndex: number;
    /** what the series draws (`data-kind`): the app picks its swatch from it */
    readonly kind: SeriesKind | undefined;
    /**
     * the stack the series piles in (`data-stack`): its own `stack`, or a band axis'
     * `barMode: "stacked"` pile; undefined when it is not stacked
     */
    readonly stack: string | undefined;
    readonly hidden: boolean;
    /** the keyboard's focus is on this series itself: the series level (`data-focused`) */
    readonly focused: boolean;
}

/**
 * The props of a legend item's control: its state as `data-*` attributes (`data-charts-part`,
 * `data-series-id`, `data-series-index`, `data-kind`, `data-stack`, `data-hidden`,
 * `data-focused`), `aria-pressed` while the series is shown, and the click that toggles it.
 */
export interface ChartLegendToggleProps {
    readonly [attribute: `data-${string}`]: string;
    readonly "aria-pressed": boolean;
    readonly onClick: () => void;
}

/**
 * A legend item as a composable: the state, and the props for the app's own control (a toggle:
 * `series.toggle` on click, `aria-pressed` while shown; `v-bind="props"`). No text and no name:
 * the app's. The id may be a value, a ref or a getter.
 */
export function useChartLegendItem<T extends ChartTypes = ChartTypes>(
    seriesId: MaybeRefOrGetter<T["seriesId"]>,
): {
    state: ComputedRef<ChartLegendItemState<T>>;
    props: ComputedRef<ChartLegendToggleProps>;
} {
    const internal = useChartInternal();
    const entry = useModelValue((state) => {
        const id = toValue(seriesId);
        const index = state.series.findIndex((series) => series.id === id);
        const series = state.series[index];
        return {
            seriesIndex: index + 1,
            kind: series?.kind,
            stack: series ? stackNameOf(series, state.axes) : undefined,
            hidden: series?.hidden ?? false,
            focused: state.focusedSeriesId === id,
        };
    }, sameEntry);
    const state = computed(
        (): ChartLegendItemState<T> => ({
            seriesId: toValue(seriesId),
            ...entry.value,
        }),
    );
    const onClick = () => {
        internal.current.value.model.run("series.toggle", {
            seriesId: toValue(seriesId),
        });
    };
    const props = computed((): ChartLegendToggleProps => {
        const { seriesIndex, kind, stack, hidden, focused } = state.value;
        return {
            ...dataAttributes({
                "charts-part": "legend-item",
                "series-id": state.value.seriesId,
                "series-index": seriesIndex,
                kind,
                stack,
                hidden,
                focused,
            }),
            "aria-pressed": !hidden,
            onClick,
        };
    });
    return { state, props };
}

function sameEntry(
    a: Omit<ChartLegendItemState, "seriesId">,
    b: Omit<ChartLegendItemState, "seriesId">,
): boolean {
    return (
        a.seriesIndex === b.seriesIndex &&
        a.kind === b.kind &&
        a.stack === b.stack &&
        a.hidden === b.hidden &&
        a.focused === b.focused
    );
}
