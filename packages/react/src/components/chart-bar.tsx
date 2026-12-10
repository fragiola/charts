import {
    type BarOrientation,
    type BarRect,
    type ChartTypes,
    type PointFields,
    pointFields,
} from "@fragiola/charts";
import type * as React from "react";
import {
    useChartContext,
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
    /**
     * where a floating bar starts on its value axis (its series' `fields.base`); undefined: it
     * starts at zero, or at its layer below in a stack
     */
    readonly base: number | undefined;
    /** a floating bar ends below its base (`data-decreasing`: a waterfall's negative step) */
    readonly decreasing: boolean;
    /** its point's other values, when its series has fields (`{ base, delta, total }`) */
    readonly fields: PointFields | undefined;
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
 * horizontal, as the document says; a floating bar from its series' `fields.base`.
 * `data-negative` marks a value under zero, `data-decreasing` a floating bar that ends below its
 * base.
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
    const { data } = useChartContext();
    const orientation = series?.orientation ?? "vertical";
    const stacked = series?.stack !== undefined;
    const decreasing = bar.base !== undefined && bar.value < bar.base;
    const state: ChartBarState = {
        bar,
        seriesId: bar.seriesId,
        seriesIndex: series?.index ?? 0,
        orientation,
        stacked,
        base: bar.base,
        decreasing,
        fields: pointFields(data.get(bar.seriesId), bar.index),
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
                decreasing,
            }),
            x: bar.x,
            y: bar.y,
            width: bar.width,
            height: bar.height,
        },
    });
}
