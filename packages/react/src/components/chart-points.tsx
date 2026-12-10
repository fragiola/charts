import {
    type ChartPointDatum,
    type ChartTypes,
    drawnPoints,
    type PointShape,
    type SeriesView,
} from "@fragiola/charts";
import * as React from "react";
import { useChartContext, useSeriesView } from "../hooks/internal.ts";
import { MemoCall } from "../utils/memo-call.tsx";
import { ChartPoint } from "./chart-point.tsx";

export interface ChartPointsProps<T extends ChartTypes = ChartTypes> {
    /** the series (default: the enclosing `Chart.Series` call's) */
    series?: SeriesView<T>;
    /**
     * called per drawn point (default: a bare `Chart.Point`). Pass a stable function (declared
     * at module level, or `useCallback`)
     */
    children?: (point: ChartPointDatum<T>) => React.ReactNode;
    /** the default points' shape (`Chart.Point`'s `shape`; default a circle) */
    shape?: PointShape;
    /**
     * the most points drawn as elements: a series drawing more renders none (a canvas' job).
     * Default 5000
     */
    max?: number;
    /**
     * which end of each mark: `"value"` (default), or `"base"`, where it starts (a rule's base
     * end: a dumbbell's other head; a ranged area's lower edge)
     */
    end?: "value" | "base";
}

const defaultPoint = (point: ChartPointDatum) => <ChartPoint point={point} />;

/**
 * `Chart.Points`: a series' points, one `Chart.Point` (or the app's children) each. For small
 * sets: while the series is downsampled (more points than pixels), or draws more than `max`
 * points (a large scatter: a canvas' job), it renders none, as a mark per point would be the DOM
 * the downsampling avoids. A missing value (`NaN`) draws no point. With `end="base"` the points
 * are where each mark starts: a rule's base end, a ranged area's lower edge.
 */
export function ChartPoints<T extends ChartTypes = ChartTypes>(
    props: ChartPointsProps<T>,
): React.ReactElement | null {
    const view = useSeriesView(props.series as SeriesView | undefined);
    const { data } = useChartContext();
    const { shape, max = 5000, end = "value" } = props;
    const shaped = React.useMemo(
        () =>
            shape === undefined
                ? defaultPoint
                : (point: ChartPointDatum) => (
                      <ChartPoint point={point} shape={shape} />
                  ),
        [shape],
    );
    const render = (props.children ?? shaped) as (
        point: ChartPointDatum,
    ) => React.ReactNode;
    const points = React.useMemo(
        () => drawnPoints(view, data, max, end),
        [data, view, max, end],
    );
    return (
        <>
            {points.map((point) => (
                <MemoCall key={point.index} render={render} args={[point]} />
            ))}
        </>
    );
}
