import type { ChartTypes, SeriesDescriptor } from "@fragiola/charts";
import * as React from "react";
import { useModelValue } from "../hooks/internal.ts";
import { MemoCall } from "../utils/memo-call.tsx";
import { type HtmlPartProps, useRenderElement } from "../utils/use-render.ts";
import { ChartLegendItem } from "./chart-legend-item.tsx";
import { ChartLegendLabel } from "./chart-legend-label.tsx";
import { ChartLegendMarker } from "./chart-legend-marker.tsx";

/** The legend's state. */
export interface ChartLegendState<T extends ChartTypes = ChartTypes> {
    /** the series as the legend lists them */
    readonly series: readonly SeriesDescriptor<T>[];
}

export type ChartLegendProps<T extends ChartTypes = ChartTypes> = HtmlPartProps<
    ChartLegendState<T>,
    HTMLDivElement
> & {
    /**
     * the last series first: a column legend then reads like a stack, whose last series
     * is on top
     */
    reversed?: boolean;
    /**
     * called per series, shown or hidden (put a `Chart.LegendItem` in it). Pass a stable
     * function (declared at module level, or `useCallback`). Without it, each series is a
     * `Chart.LegendItem` holding a `Chart.LegendMarker` (hidden from assistive technology) and
     * a `Chart.LegendLabel` (the series' id, the app's own string): name the series in the
     * children function when its id is not its name
     */
    children?: (series: SeriesDescriptor<T>) => React.ReactNode;
};

/** A series' toggle with a marker and its id. */
const defaultItem = (series: SeriesDescriptor): React.ReactNode => (
    <ChartLegendItem seriesId={series.id}>
        <ChartLegendMarker />
        <ChartLegendLabel />
    </ChartLegendItem>
);

/**
 * `Chart.Legend`: a `div` (`role="group"`, named by the app's `aria-label`; pass another `role`
 * to change it) with an entry per series of the document, in the document's order (`reversed`:
 * the other way). A stack's series are entries like any other: each item says its stack
 * (`data-stack`) and its kind (`data-kind`). Its items are tab stops in the order it lists
 * them, after the plot's when the app renders it after the plot.
 */
export function ChartLegend<T extends ChartTypes = ChartTypes>(
    props: ChartLegendProps<T>,
): React.ReactElement {
    const { children, reversed, ...rest } =
        props as unknown as ChartLegendProps;
    const all = useModelValue((state) => state.series);
    const series = React.useMemo(
        () => (reversed ? [...all].reverse() : all),
        [all, reversed],
    );
    return useRenderElement("div", rest, {
        state: { series },
        props: {
            ...(reversed ? { "data-reversed": "" } : {}),
            "data-charts-part": "legend",
            role: "group",
            children: series.map((descriptor) => (
                <MemoCall
                    key={descriptor.id}
                    render={children ?? defaultItem}
                    args={[descriptor]}
                />
            )),
        },
    });
}
