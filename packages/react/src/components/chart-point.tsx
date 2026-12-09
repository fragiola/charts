import type { ChartTypes } from "@fragiola/charts";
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

/** A drawn point: its series, its index in the series' data, its values and its pixels. */
export interface ChartPointDatum<T extends ChartTypes = ChartTypes> {
    readonly seriesId: T["seriesId"];
    readonly index: number;
    readonly x: number;
    readonly y: number;
    readonly px: number;
    readonly py: number;
}

/** A point's state. */
export interface ChartPointState<T extends ChartTypes = ChartTypes> {
    readonly point: ChartPointDatum<T>;
    /** its series' place among the document's series, from 1 (`data-series-index`) */
    readonly seriesIndex: number;
    readonly selected: boolean;
    readonly hovered: boolean;
}

export type ChartPointProps<T extends ChartTypes = ChartTypes> = SvgPartProps<
    ChartPointState<T>,
    SVGCircleElement,
    "cx" | "cy"
> & {
    point: ChartPointDatum<T>;
};

/**
 * `Chart.Point`: a point's `circle` at its pixels. Its radius is the `r` attribute, 3 until the
 * app gives its own: as a prop (`r={5}`) or in CSS (`r: 5px`, which wins over the attribute).
 */
export function ChartPoint<T extends ChartTypes = ChartTypes>(
    props: ChartPointProps<T>,
): React.ReactElement {
    const { point, ...rest } = props as unknown as ChartPointProps;
    const series = useSeriesOf(point.seriesId);
    const selected = useModelValue((state) =>
        state.selection.some(
            (entry) =>
                entry.seriesId === point.seriesId &&
                entry.index === point.index,
        ),
    );
    const hovered = useEngineValue(["hover"], (engine) => {
        const target = engine.get("hover")?.target;
        return (
            target?.seriesId === point.seriesId && target.index === point.index
        );
    });
    return useRenderElement("circle", rest, {
        state: { point, seriesIndex: series?.index ?? 0, selected, hovered },
        props: {
            ...dataAttributes({
                "charts-part": "point",
                "series-id": point.seriesId,
                "series-index": series?.index,
                index: point.index,
                selected,
                hovered,
            }),
            cx: point.px,
            cy: point.py,
            r: 3,
        },
    });
}
