import type { BarRect, ChartTypes, SeriesView } from "@fragiola/charts";
import type * as React from "react";
import { useSeriesView } from "../hooks/internal.ts";
import { MemoCall } from "../utils/memo-call.tsx";
import { ChartBar } from "./chart-bar.tsx";

export interface ChartBarsProps<T extends ChartTypes = ChartTypes> {
    /** the series (default: the enclosing `Chart.Series` call's) */
    series?: SeriesView<T>;
    /**
     * called per bar (default: a bare `Chart.Bar`). Pass a stable function (declared at module
     * level, or `useCallback`): an inline one calls every bar again on each render of the app
     */
    children?: (bar: BarRect) => React.ReactNode;
}

const defaultBar = (bar: BarRect) => <ChartBar bar={bar} />;

/**
 * `Chart.Bars`: a bar series' bars, one `Chart.Bar` (or the app's children) per category that
 * has a value. Grouped, stacked and horizontal bars are the same part: the document decides
 * (`barMode`, `stack`, `orientation`).
 */
export function ChartBars<T extends ChartTypes = ChartTypes>(
    props: ChartBarsProps<T>,
): React.ReactElement {
    const view = useSeriesView(props.series as SeriesView | undefined);
    const render = props.children ?? defaultBar;
    return (
        <>
            {view.bars.map((bar) => (
                <MemoCall key={bar.index} render={render} args={[bar]} />
            ))}
        </>
    );
}
