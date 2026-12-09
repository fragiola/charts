import type {
    AxisView,
    ChartTypes,
    Hover,
    HoverTarget,
    PlotRect,
} from "@fragiola/charts";
import * as React from "react";
import { useEngineValue, useSeriesOf } from "../hooks/internal.ts";
import { useChartHover } from "../hooks/use-chart-hover.ts";
import {
    dataAttributes,
    type SvgPartProps,
    useRenderElement,
} from "../utils/use-render.ts";

/** The crosshair's state: the hover (never null while the crosshair is rendered) and the plot. */
export interface ChartCrosshairState<T extends ChartTypes = ChartTypes> {
    readonly hover: Hover<T>;
    readonly plot: PlotRect;
    /** a point is under the pointer */
    readonly targeted: boolean;
    /**
     * the points the crosshair shows: the one under the pointer (`scope="point"`), or every
     * visible series' point at its place on the category or x axis (`scope="axis"`)
     */
    readonly points: readonly HoverTarget<T>[];
}

export type ChartCrosshairProps<T extends ChartTypes = ChartTypes> =
    SvgPartProps<ChartCrosshairState<T>, SVGGElement> & {
        /**
         * which points it shows: `"point"` (default), the one under the pointer; `"axis"`,
         * every series' point at that place
         */
        scope?: "point" | "axis";
        /**
         * default: a `Chart.CrosshairLine` and a `Chart.CrosshairMarker` per point of the
         * scope. A function gets the state (`state.points`)
         */
        children?:
            | React.ReactNode
            | ((state: ChartCrosshairState<T>) => React.ReactNode);
    };

const CrosshairContext = React.createContext<ChartCrosshairState | null>(null);

function useCrosshair(part: string): ChartCrosshairState {
    const state = React.useContext(CrosshairContext);
    if (!state)
        throw new Error(`Chart.${part} must be inside <Chart.Crosshair>`);
    return state;
}

const NO_POINTS: readonly HoverTarget[] = Object.freeze([]);

/**
 * `Chart.Crosshair`: a `g` rendered only while the pointer is over the plot. The only parts that
 * re-render on a pointer move are the crosshair and the tooltip.
 */
export function ChartCrosshair<T extends ChartTypes = ChartTypes>(
    props: ChartCrosshairProps<T>,
): React.ReactElement | null {
    const hover = useChartHover();
    return hover ? (
        <CrosshairGroup
            {...(props as unknown as ChartCrosshairProps)}
            hover={hover}
        />
    ) : null;
}

function CrosshairGroup(props: ChartCrosshairProps & { hover: Hover }) {
    const { hover, scope = "point", children, ...rest } = props;
    const plot = useEngineValue(["view"], (engine) => engine.get("view").plot);
    const points = useEngineValue(["hover", "view"], (engine) =>
        scope === "axis"
            ? engine.get("hover-points")
            : (engine.get("hover")?.target ?? null),
    );
    const state = React.useMemo<ChartCrosshairState>(
        () => ({
            hover,
            plot,
            targeted: hover.target !== null,
            points: Array.isArray(points)
                ? points
                : points
                  ? [points as HoverTarget]
                  : NO_POINTS,
        }),
        [hover, plot, points],
    );
    const content =
        typeof children === "function"
            ? children(state)
            : (children ?? (
                  <>
                      <ChartCrosshairLine />
                      {state.points.map((point) => (
                          <ChartCrosshairMarker
                              key={point.seriesId}
                              point={point}
                          />
                      ))}
                  </>
              ));
    return useRenderElement("g", rest, {
        state,
        props: {
            ...dataAttributes({
                "charts-part": "crosshair",
                scope,
                targeted: state.targeted,
            }),
            pointerEvents: "none",
            children: (
                <CrosshairContext.Provider value={state}>
                    {content}
                </CrosshairContext.Provider>
            ),
        },
    });
}

/** A crosshair line's state: the crosshair's, and where the line is on its axis. */
export interface ChartCrosshairLineState<T extends ChartTypes = ChartTypes>
    extends ChartCrosshairState<T> {
    /** the axis the line reads, when one was given */
    readonly axisId: T["axisId"] | undefined;
    /** the dimension the line marks a place on: an `x` line is vertical */
    readonly dimension: "x" | "y";
    /** the line's pixel along that dimension */
    readonly position: number;
    /**
     * the value at the line on its axis, in the axis' units (a band axis: the band's index):
     * what the app formats beside the axis. Undefined without an `axisId`
     */
    readonly value: number | undefined;
}

export type ChartCrosshairLineProps<T extends ChartTypes = ChartTypes> =
    SvgPartProps<
        ChartCrosshairLineState<T>,
        SVGLineElement,
        "x1" | "x2" | "y1" | "y2"
    > & {
        /**
         * the axis the line marks a place on: its dimension is the line's, and its value at the
         * line is in the state. One line per axis draws a crosshair on each
         */
        axisId?: T["axisId"];
        /** without an `axisId`: vertical (`"x"`, default) or horizontal (`"y"`) */
        dimension?: "x" | "y";
        /**
         * the line goes through the point under the pointer when there is one, and through the
         * middle of the band on a band axis (default); `false`: it follows the pointer
         */
        snap?: boolean;
    };

/** Where a crosshair line is: its pixel and its value on the axis. */
function lineAt(
    hover: Hover,
    dimension: "x" | "y",
    axis: AxisView | undefined,
    snap: boolean,
): { position: number; value: number | undefined } {
    const pointer = dimension === "x" ? hover.x : hover.y;
    const target =
        snap && hover.target
            ? dimension === "x"
                ? hover.target.px
                : hover.target.py
            : undefined;
    const position = target ?? pointer;
    if (!axis) return { position, value: undefined };
    if (axis.scale.kind === "band") {
        const index = Math.floor(axis.scale.invert(pointer));
        // on a band axis the place is a band: the line stands on its middle
        return {
            position:
                target ??
                (snap
                    ? axis.scale.position(index) + axis.scale.bandwidth / 2
                    : pointer),
            value: index,
        };
    }
    return { position, value: axis.scale.invert(position) };
}

/**
 * `Chart.CrosshairLine`: a `line` across the plot at the hover: through the point under the
 * pointer, or at the pointer. With an `axisId` it is that axis' line (`data-axis-id`), and its
 * state holds the axis' value there.
 */
export function ChartCrosshairLine<T extends ChartTypes = ChartTypes>(
    props: ChartCrosshairLineProps<T>,
): React.ReactElement {
    const {
        axisId,
        dimension: given = "x",
        snap = true,
        ...rest
    } = props as unknown as ChartCrosshairLineProps;
    const crosshair = useCrosshair("CrosshairLine");
    const axis = useEngineValue(["view"], (engine) =>
        axisId === undefined ? undefined : engine.get("view").axisBy[axisId],
    );
    const { hover, plot } = crosshair;
    const dimension = axis?.dimension ?? given;
    const { position, value } = lineAt(hover, dimension, axis, snap);
    const line =
        dimension === "x"
            ? {
                  x1: position,
                  x2: position,
                  y1: plot.y,
                  y2: plot.y + plot.height,
              }
            : {
                  x1: plot.x,
                  x2: plot.x + plot.width,
                  y1: position,
                  y2: position,
              };
    return useRenderElement("line", rest, {
        state: { ...crosshair, axisId, dimension, position, value },
        props: {
            ...dataAttributes({
                "charts-part": "crosshair-line",
                "axis-id": axisId,
                dimension,
            }),
            ...line,
        },
    });
}

/** A crosshair marker's state: the crosshair's, and the point it is on. */
export interface ChartCrosshairMarkerState<T extends ChartTypes = ChartTypes>
    extends ChartCrosshairState<T> {
    readonly point: HoverTarget<T>;
    /** its series' place among the document's series, from 1 (`data-series-index`) */
    readonly seriesIndex: number;
}

export type ChartCrosshairMarkerProps<T extends ChartTypes = ChartTypes> =
    SvgPartProps<
        ChartCrosshairMarkerState<T>,
        SVGCircleElement,
        "cx" | "cy"
    > & {
        /** the point it marks (default: the one under the pointer); one of `state.points` */
        point?: HoverTarget<T>;
    };

/**
 * `Chart.CrosshairMarker`: a `circle` on a hovered point (none without one). Its radius is the
 * `r` attribute, 4 until the app gives its own, as a prop or in CSS.
 */
export function ChartCrosshairMarker<T extends ChartTypes = ChartTypes>(
    props: ChartCrosshairMarkerProps<T>,
): React.ReactElement | null {
    const { point, ...rest } = props as unknown as ChartCrosshairMarkerProps;
    const crosshair = useCrosshair("CrosshairMarker");
    const target = point ?? crosshair.hover.target;
    const series = useSeriesOf(target?.seriesId);
    const element = useRenderElement("circle", rest, {
        state: {
            ...crosshair,
            point: target as HoverTarget,
            seriesIndex: series?.index ?? 0,
        },
        props: {
            ...dataAttributes({
                "charts-part": "crosshair-marker",
                "series-id": target?.seriesId,
                "series-index": series?.index,
                index: target?.index,
            }),
            cx: target?.px ?? 0,
            cy: target?.py ?? 0,
            r: 4,
        },
    });
    return target ? element : null;
}
