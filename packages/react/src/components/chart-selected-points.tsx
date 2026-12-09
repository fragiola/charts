import { type ChartTypes, type PointRef, pointPixels } from "@fragiola/charts";
import * as React from "react";
import { useChartContext, useModelValue } from "../hooks/internal.ts";
import { useChartView } from "../hooks/use-chart-view.ts";
import { MemoCall } from "../utils/memo-call.tsx";
import {
    dataAttributes,
    type SvgPartProps,
    useRenderElement,
} from "../utils/use-render.ts";
import { PlotClipContext } from "./chart-plot.tsx";
import { ChartPoint, type ChartPointDatum } from "./chart-point.tsx";

/** The selected points' layer state. */
export interface ChartSelectedPointsState {
    readonly count: number;
}

export type ChartSelectedPointsProps<T extends ChartTypes = ChartTypes> =
    SvgPartProps<ChartSelectedPointsState, SVGGElement> & {
        /**
         * called per selected point of a visible series (default: a bare `Chart.Point`). Pass a
         * stable function (declared at module level, or `useCallback`)
         */
        children?: (point: ChartPointDatum<T>) => React.ReactNode;
    };

const defaultPoint = (point: ChartPointDatum) => <ChartPoint point={point} />;

/**
 * `Chart.SelectedPoints`: a `g` (clipped to the plot) with a mark per selected point, wherever
 * the series is drawn: the way a canvas chart shows its selection in the DOM layer, with
 * `className` and `data-*` like any part. A point of a hidden series, or past its data's end, is
 * left out.
 */
export function ChartSelectedPoints<T extends ChartTypes = ChartTypes>(
    props: ChartSelectedPointsProps<T>,
): React.ReactElement {
    const { children, ...rest } = props as unknown as ChartSelectedPointsProps;
    const { data } = useChartContext();
    const clipId = React.useContext(PlotClipContext);
    const selection = useModelValue((state) => state.selection);
    const view = useChartView();
    const points = React.useMemo(
        () => datumsOf(selection, view, data),
        [selection, view, data],
    );
    const render = children ?? defaultPoint;
    return useRenderElement("g", rest, {
        state: { count: points.length },
        props: {
            ...dataAttributes({ "charts-part": "selected-points" }),
            clipPath: clipId ? `url(#${clipId})` : undefined,
            children: points.map((point) => (
                <MemoCall
                    key={`${point.seriesId}\u0000${point.index}`}
                    render={render}
                    args={[point]}
                />
            )),
        },
    });
}

/** The selected points' values and pixels, from the view's scales. */
function datumsOf(
    selection: readonly PointRef[],
    view: ReturnType<typeof useChartView>,
    data: ReturnType<typeof useChartContext>["data"],
): ChartPointDatum[] {
    const list: ChartPointDatum[] = [];
    for (const ref of selection) {
        const series = view.series.find(
            (entry) => entry.seriesId === ref.seriesId,
        );
        const stored = data.get(ref.seriesId);
        if (!series || !stored || ref.index >= stored.length) continue;
        const pixels = pointPixels(
            view,
            { id: series.seriesId, ...series },
            stored,
            ref.index,
        );
        if (!pixels) continue;
        const x = stored.x[ref.index] as number;
        const y = stored.y[ref.index] as number;
        const { px, py } = pixels;
        list.push({ seriesId: ref.seriesId, index: ref.index, x, y, px, py });
    }
    return list;
}
