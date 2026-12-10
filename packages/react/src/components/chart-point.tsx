import {
    type ChartPointDatum,
    type ChartTypes,
    type PointShape,
    pointShapePath,
} from "@fragiola/charts";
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
    SVGCircleElement | SVGPathElement,
    "cx" | "cy" | "d"
> & {
    point: ChartPointDatum<T>;
    /**
     * the point's shape (default `"circle"`): the cue beside colour that tells one series'
     * points from another's, the same shapes the canvas and WebGL painters draw from the
     * `--charts-series-<n>-point-shape` token. Another shape is a `path` as wide as `2 × r`,
     * and carries `data-shape`
     */
    shape?: PointShape;
};

/**
 * `Chart.Point`: a point's `circle` at its pixels. Its radius is the `r` attribute, 3 until the
 * app gives its own: as a prop (`r={5}`) or in CSS (`r: 5px`, which wins over the attribute). A
 * bubble's (a sized scatter's point) is its own radius, `point.r`, until the app gives another.
 * With a `shape` that is not a circle it is a `path` of that shape instead, sized by the `r`
 * prop alone (a bubble's: its own).
 */
export function ChartPoint<T extends ChartTypes = ChartTypes>(
    props: ChartPointProps<T>,
): React.ReactElement {
    const {
        point,
        shape = "circle",
        ...rest
    } = props as unknown as ChartPointProps;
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
    const state = {
        point,
        seriesIndex: series?.index ?? 0,
        selected,
        hovered,
    };
    const attributes = dataAttributes({
        "charts-part": "point",
        "series-id": point.seriesId,
        "series-index": series?.index,
        index: point.index,
        shape: shape === "circle" ? undefined : shape,
        selected,
        hovered,
    });
    const { r, ...shaped } = rest;
    // a bubble's own radius until the app's
    const fallback = point.r ?? 3;
    const radius = Number(r ?? fallback);
    const d = pointShapePath(
        shape,
        point.px,
        point.py,
        (Number.isFinite(radius) ? radius : fallback) * 2,
    );
    // (one hook call whatever the shape: the element's tag is its argument)
    return useRenderElement(
        shape === "circle" ? "circle" : "path",
        shape === "circle" ? rest : shaped,
        {
            state,
            props:
                shape === "circle"
                    ? {
                          ...attributes,
                          cx: point.px,
                          cy: point.py,
                          r: fallback,
                      }
                    : { ...attributes, d },
        },
    );
}
