import type { PlotRect } from "@fragiola/charts";
import type * as React from "react";
import { useEngineValue } from "../hooks/internal.ts";
import { useChartEmpty } from "../hooks/use-chart-empty.ts";
import { type HtmlPartProps, useRenderElement } from "../utils/use-render.ts";

/** The empty state's state: the plot it covers. */
export interface ChartEmptyState {
    readonly plot: PlotRect;
}

export type ChartEmptyProps = HtmlPartProps<ChartEmptyState, HTMLDivElement> & {
    /** what the chart shows while it has no data: the app's message and actions */
    children?: React.ReactNode;
};

/**
 * `Chart.Empty`: the app's children while the chart has no data (no series of the document has
 * a point in the data store), in a `div` over the plot area; nothing is rendered while there is
 * data. It has no text, no role and no name of its own. A sibling of `Chart.Plot`, inside
 * `Chart.Root`. It reads the emptiness alone: appending to a chart that has data, or replacing
 * its data, renders it zero times.
 */
export function ChartEmpty(props: ChartEmptyProps): React.ReactElement | null {
    const empty = useChartEmpty();
    return empty ? <EmptyElement {...props} /> : null;
}

function EmptyElement(props: ChartEmptyProps) {
    const { children, ...rest } = props;
    const plot = useEngineValue(["view"], (engine) => engine.get("view").plot);
    return useRenderElement("div", rest, {
        state: { plot },
        props: { "data-charts-part": "empty", children },
        style: {
            position: "absolute",
            left: plot.x,
            top: plot.y,
            width: Math.max(0, plot.width),
            height: Math.max(0, plot.height),
        },
    });
}
