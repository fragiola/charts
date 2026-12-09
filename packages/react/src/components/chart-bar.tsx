import type { BarOrientation, BarRect, ChartTypes } from "@fragiola/charts";
import type * as React from "react";
import {
    useEngineValue,
    useModelValue,
    useSeriesOf,
} from "../hooks/internal.ts";
import {
    dataAttributes,
    type SvgPartProps,
    useRenderElement,
} from "../utils/use-render.ts";

/** A bar's state. */
export interface ChartBarState<T extends ChartTypes = ChartTypes> {
    readonly bar: BarRect;
    readonly seriesId: T["seriesId"];
    /** its series' place among the document's series, from 1 (`data-series-index`) */
    readonly seriesIndex: number;
    /** which way it grows: `"vertical"`, or `"horizontal"` on a band y axis (`data-orientation`) */
    readonly orientation: BarOrientation;
    /** it is a layer of a stack (`data-stacked`) */
    readonly stacked: boolean;
    readonly selected: boolean;
    /** the pointer is over this bar's point */
    readonly hovered: boolean;
}

export type ChartBarProps<T extends ChartTypes = ChartTypes> = SvgPartProps<
    ChartBarState<T>,
    SVGRectElement,
    "x" | "y" | "width" | "height"
> & {
    bar: BarRect;
};

/**
 * `Chart.Bar`: one bar's `rect`, placed by the engine: grouped or stacked, vertical or
 * horizontal, as the document says. `data-negative` marks a value under zero.
 */
export function ChartBar<T extends ChartTypes = ChartTypes>(
    props: ChartBarProps<T>,
): React.ReactElement {
    const { bar, ...rest } = props;
    const series = useSeriesOf(bar.seriesId);
    const selected = useModelValue((state) =>
        state.selection.some(
            (point) =>
                point.seriesId === bar.seriesId && point.index === bar.index,
        ),
    );
    const hovered = useEngineValue(["hover"], (engine) => {
        const target = engine.get("hover")?.target;
        return target?.seriesId === bar.seriesId && target.index === bar.index;
    });
    const orientation = series?.orientation ?? "vertical";
    const stacked = series?.stack !== undefined;
    const state: ChartBarState = {
        bar,
        seriesId: bar.seriesId,
        seriesIndex: series?.index ?? 0,
        orientation,
        stacked,
        selected,
        hovered,
    };
    return useRenderElement("rect", rest, {
        state: state as ChartBarState<T>,
        props: {
            ...dataAttributes({
                "charts-part": "bar",
                "series-id": bar.seriesId,
                "series-index": series?.index,
                index: bar.index,
                orientation,
                stacked,
                selected,
                hovered,
                negative: bar.value < 0,
            }),
            x: bar.x,
            y: bar.y,
            width: bar.width,
            height: bar.height,
        },
    });
}
