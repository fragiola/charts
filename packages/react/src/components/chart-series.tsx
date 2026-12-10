import type { ChartTypes, SeriesKind, SeriesView } from "@fragiola/charts";
import * as React from "react";
import { SeriesContext, useEngineValue } from "../hooks/internal.ts";
import {
    type ChartSeriesState,
    useChartSeries,
} from "../hooks/use-chart-series.ts";
import { MemoCall } from "../utils/memo-call.tsx";
import { type SvgPartProps, useRenderElement } from "../utils/use-render.ts";
import { ChartArea } from "./chart-area.tsx";
import { ChartBars } from "./chart-bars.tsx";
import { ChartLine } from "./chart-line.tsx";
import { PlotClipContext } from "./chart-plot.tsx";
import { ChartPoints } from "./chart-points.tsx";
import { ChartRules } from "./chart-rules.tsx";

/** The series layer's state. */
export interface ChartSeriesLayerState {
    readonly count: number;
}

export type ChartSeriesProps<T extends ChartTypes = ChartTypes> = SvgPartProps<
    ChartSeriesLayerState,
    SVGGElement
> & {
    /** only the series of these kinds */
    kind?: SeriesKind | readonly SeriesKind[];
    /**
     * Called once per visible series, inside its `g` (`Chart.SeriesItem`); a stable function
     * re-renders only the series whose geometry changed. Without it, each series is drawn by
     * the bare part of its kind: a `Chart.Line`, a `Chart.Area` under its `Chart.Line`,
     * `Chart.Bars`, `Chart.Points`, or a rule's `Chart.Rules` under its `Chart.Points`.
     */
    children?: (series: SeriesView<T>) => React.ReactNode;
    /** props of each series' `g`, or a function of its state */
    itemClassName?:
        | string
        | ((state: ChartSeriesState<T>) => string | undefined);
};

/** One series' `g`. */
function SeriesItem(props: {
    series: SeriesView;
    className?:
        | string
        | ((state: ChartSeriesState) => string | undefined)
        | undefined;
    draw: (series: SeriesView) => React.ReactNode;
}) {
    const { state, props: own } = useChartSeries(props.series);
    return useRenderElement(
        "g",
        { className: props.className },
        {
            state,
            props: {
                ...own,
                "data-charts-part": "series",
                children: (
                    <SeriesContext.Provider value={props.series}>
                        <MemoCall render={props.draw} args={[props.series]} />
                    </SeriesContext.Provider>
                ),
            },
        },
    );
}

const MemoSeriesItem = React.memo(SeriesItem);

/** A series drawn by the bare part of its kind (a layout's series has none). */
const drawByKind = (series: SeriesView): React.ReactNode => {
    switch (series.kind) {
        case "line":
            return <ChartLine />;
        case "area":
            return (
                <>
                    <ChartArea />
                    <ChartLine />
                </>
            );
        case "bar":
            return <ChartBars />;
        case "scatter":
            return <ChartPoints />;
        case "rule":
            return (
                <>
                    <ChartRules />
                    <ChartPoints />
                </>
            );
        default:
            return null;
    }
};

/**
 * `Chart.Series`: the series layer (a `g` clipped to the plot), and a `g` per visible series
 * (`data-charts-part="series"`, `data-series-id`, `data-series-index`, `data-kind`, `data-selected`) around the app's
 * children for it.
 */
export function ChartSeries<T extends ChartTypes = ChartTypes>(
    props: ChartSeriesProps<T>,
): React.ReactElement {
    // inside, ids are strings: the registry types only what the app's functions get
    const { kind, children, itemClassName, ...rest } =
        props as unknown as ChartSeriesProps;
    const clipId = React.useContext(PlotClipContext);
    const all = useEngineValue(["view"], (engine) => engine.get("view").series);
    const kinds =
        kind === undefined ? undefined : Array.isArray(kind) ? kind : [kind];
    const series = kinds
        ? all.filter((view) => kinds.includes(view.kind))
        : all;
    return useRenderElement("g", rest, {
        state: { count: series.length },
        props: {
            "data-charts-part": "series-layer",
            clipPath: clipId ? `url(#${clipId})` : undefined,
            children: series.map((view) => (
                <MemoSeriesItem
                    key={view.seriesId}
                    series={view}
                    className={itemClassName}
                    draw={children ?? drawByKind}
                />
            )),
        },
    });
}
