import type { ChartTypes, PointShape, SeriesView } from "@fragiola/charts";
import * as React from "react";
import { useChartContext, useSeriesView } from "../hooks/internal.ts";
import { MemoCall } from "../utils/memo-call.tsx";
import { ChartPoint, type ChartPointDatum } from "./chart-point.tsx";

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
}

const defaultPoint = (point: ChartPointDatum) => <ChartPoint point={point} />;

/**
 * `Chart.Points`: a series' points, one `Chart.Point` (or the app's children) each. For small
 * sets: while the series is downsampled (more points than pixels), or draws more than `max`
 * points (a large scatter: a canvas' job), it renders none, as a mark per point would be the DOM
 * the downsampling avoids. A missing value (`NaN`) draws no point.
 */
export function ChartPoints<T extends ChartTypes = ChartTypes>(
    props: ChartPointsProps<T>,
): React.ReactElement | null {
    const view = useSeriesView(props.series as SeriesView | undefined);
    const { data } = useChartContext();
    const { shape, max = 5000 } = props;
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
    const points = React.useMemo(() => {
        const stored = data.get(view.seriesId);
        if (!stored || view.downsampled || view.length > max) return [];
        const list: ChartPointDatum[] = [];
        for (let i = 0; i < view.length; i++) {
            const index = view.start + i;
            const px = view.points[i * 2] as number;
            const py = view.points[i * 2 + 1] as number;
            // a missing value (NaN) has no place: no point is drawn for it
            if (!Number.isFinite(px) || !Number.isFinite(py)) continue;
            list.push({
                seriesId: view.seriesId,
                index,
                x: stored.x[index] as number,
                y: stored.y[index] as number,
                px,
                py,
            });
        }
        return list;
    }, [data, view, max]);
    return (
        <>
            {points.map((point) => (
                <MemoCall key={point.index} render={render} args={[point]} />
            ))}
        </>
    );
}
