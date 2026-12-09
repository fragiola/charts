import { dataAttributes } from "../utils/use-render.ts";
import { useChartContext, useModelValue } from "./internal.ts";

/** A legend item's state: the series and whether it is hidden. */
export interface ChartLegendItemState {
    readonly seriesId: string;
    /** its place among the document's series, from 1 (`data-series-index`); 0: no such series */
    readonly seriesIndex: number;
    readonly hidden: boolean;
}

/**
 * A legend item as a part hook: the state, and the props for the app's own control (a toggle:
 * `series.toggle` on click, `aria-pressed` while shown). No text and no name: the app's.
 */
export function useChartLegendItem(seriesId: string): {
    state: ChartLegendItemState;
    props: Record<string, unknown>;
} {
    const { model } = useChartContext();
    const hidden = useModelValue(
        (state) =>
            state.series.find((entry) => entry.id === seriesId)?.hidden ??
            false,
    );
    const seriesIndex = useModelValue(
        (state) => state.series.findIndex((entry) => entry.id === seriesId) + 1,
    );
    return {
        state: { seriesId, seriesIndex, hidden },
        props: {
            ...dataAttributes({
                "charts-part": "legend-item",
                "series-id": seriesId,
                "series-index": seriesIndex,
                hidden,
            }),
            "aria-pressed": !hidden,
            onClick: () => {
                model.run("series.toggle", { seriesId });
            },
        },
    };
}
