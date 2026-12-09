import {
    type ChartTypes,
    type SeriesKind,
    stackNameOf,
} from "@fragiola/charts";
import { dataAttributes } from "../utils/use-render.ts";
import { useChartContext, useModelValue } from "./internal.ts";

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
 * A legend item as a part hook: the state, and the props for the app's own control (a toggle:
 * `series.toggle` on click, `aria-pressed` while shown). No text and no name: the app's.
 */
export function useChartLegendItem<T extends ChartTypes = ChartTypes>(
    seriesId: T["seriesId"],
): {
    state: ChartLegendItemState<T>;
    props: ChartLegendToggleProps;
} {
    const { model } = useChartContext<T>();
    const hidden = useModelValue(
        (state) =>
            state.series.find((entry) => entry.id === seriesId)?.hidden ??
            false,
    );
    const seriesIndex = useModelValue(
        (state) => state.series.findIndex((entry) => entry.id === seriesId) + 1,
    );
    const kind = useModelValue(
        (state) => state.series.find((entry) => entry.id === seriesId)?.kind,
    );
    const stack = useModelValue((state) => {
        const series = state.series.find((entry) => entry.id === seriesId);
        return series ? stackNameOf(series, state.axes) : undefined;
    });
    const focused = useModelValue(
        (state) => state.focusedSeriesId === seriesId,
    );
    return {
        state: { seriesId, seriesIndex, kind, stack, hidden, focused },
        props: {
            ...dataAttributes({
                "charts-part": "legend-item",
                "series-id": seriesId,
                "series-index": seriesIndex,
                kind,
                stack,
                hidden,
                focused,
            }),
            "aria-pressed": !hidden,
            onClick: () => {
                model.run("series.toggle", { seriesId });
            },
        },
    };
}
