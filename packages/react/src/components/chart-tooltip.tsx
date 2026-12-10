import {
    axisValueText,
    type ChartTypes,
    type Hover,
    type HoverTarget,
    type PlotRect,
    placeTooltip,
    type TooltipAlign,
    type TooltipSide,
    tooltipAnchor,
} from "@fragiola/charts";
import * as React from "react";
import {
    useEngineValue,
    useModelValue,
    useSeriesOf,
} from "../hooks/internal.ts";
import { useChartFormat } from "../hooks/use-chart-format.ts";
import { useChartHover } from "../hooks/use-chart-hover.ts";
import {
    dataAttributes,
    type HtmlPartProps,
    useRenderElement,
} from "../utils/use-render.ts";
import { ChartTooltipItem } from "./chart-tooltip-item.tsx";
import { ChartTooltipTitle } from "./chart-tooltip-title.tsx";

/** The tooltip's state. */
export interface ChartTooltipState<T extends ChartTypes = ChartTypes> {
    /** the point under the pointer (with `scope="axis"` and none: the first of `points`) */
    readonly target: HoverTarget<T>;
    /**
     * the points the tooltip is for: the one under the pointer (`scope="point"`), or every
     * visible series' point at its place on the category or x axis (`scope="axis"`), in the
     * series' order
     */
    readonly points: readonly HoverTarget<T>[];
    readonly scope: "point" | "axis";
    readonly hover: Hover<T>;
    readonly plot: PlotRect;
    /** the side of its anchor the tooltip is on: the one asked for, or the opposite after a flip */
    readonly side: TooltipSide;
    readonly align: TooltipAlign;
}

export type ChartTooltipProps<T extends ChartTypes = ChartTypes> =
    HtmlPartProps<ChartTooltipState<T>, HTMLDivElement> & {
        /**
         * what it shows: `"point"` (default), the point under the pointer; `"axis"`, every
         * series' point at that place (`state.points`), anchored on the place along the axis
         * and on the pointer across it
         */
        scope?: "point" | "axis";
        /** the side of the anchor it opens on (default `"right"`); it flips when it does not fit */
        side?: TooltipSide;
        /** where it sits along that side: `"start"`, `"center"` (default) or `"end"` */
        align?: TooltipAlign;
        /** the gap between the anchor and the tooltip, in pixels (default 8) */
        offset?: number;
        /**
         * the tooltip's content: the app's text for the point, or for `state.points`, with the
         * tooltip's parts or the app's own elements. Without it: a `Chart.TooltipTitle` (the
         * place's value along the axis), then a `Chart.TooltipItem` per point (`data-series-id`,
         * `data-series-index`) holding a marker, the series' id (the app's own string) and its
         * values; the values are written by the `format` of `Chart.Root`, and the title and
         * values are left out without one
         */
        children?: (
            target: HoverTarget<T>,
            state: ChartTooltipState<T>,
        ) => React.ReactNode;
    };

/**
 * `Chart.Tooltip`: a `div` over the chart beside the hovered point, rendered only while there
 * is one. It is placed by the part: on `side` at `offset` pixels, flipped to the opposite side
 * when it would leave the plot, and kept inside the plot (`placeTooltip`), with a structural
 * `transform`: no CSS `translate` of the app's is needed, and none is relied on. `data-side`
 * and `data-align` say where it ended. Its content, look and words are the app's.
 */
export function ChartTooltip<T extends ChartTypes = ChartTypes>(
    props: ChartTooltipProps<T>,
): React.ReactElement | null {
    const { scope = "point" } = props;
    const hover = useChartHover();
    const points = useEngineValue(["hover", "view"], (engine) =>
        scope === "axis" ? engine.get("hover-points") : NO_POINTS,
    );
    const target = hover?.target ?? points[0];
    if (!hover || !target) return null;
    return (
        <TooltipElement
            {...(props as unknown as ChartTooltipProps)}
            hover={hover}
            target={target}
            points={scope === "axis" ? points : undefined}
        />
    );
}

/** What the tooltip's inner parts read: its state, and how the root's `format` writes a value. */
interface TooltipContextValue {
    readonly state: ChartTooltipState;
    /** one value of an axis as the root's `format` writes it; undefined: the root has none */
    readonly text:
        | ((axisId: string | undefined, value: number) => string)
        | undefined;
}

const TooltipContext = React.createContext<TooltipContextValue | null>(null);

/** @internal The enclosing `Chart.Tooltip`'s state and value writer; throws outside one. */
export function useTooltipContext(part: string): TooltipContextValue {
    const tooltip = React.useContext(TooltipContext);
    if (!tooltip)
        throw new Error(`Chart.${part} must be inside <Chart.Tooltip>`);
    return tooltip;
}

/** The content of a tooltip with no children: its title and an item per point. */
function DefaultContent(props: {
    points: readonly HoverTarget[];
    titled: boolean;
}): React.ReactElement {
    return (
        <>
            {props.titled ? <ChartTooltipTitle /> : null}
            {props.points.map((point) => (
                <ChartTooltipItem key={point.seriesId} point={point} />
            ))}
        </>
    );
}

const NO_POINTS: readonly HoverTarget[] = Object.freeze([]);
const NO_SIZE = Object.freeze({ width: 0, height: 0 });

function TooltipElement(
    props: ChartTooltipProps & {
        hover: Hover;
        target: HoverTarget;
        points: readonly HoverTarget[] | undefined;
    },
) {
    const {
        hover,
        target,
        points: shared,
        scope = "point",
        side: wanted = "right",
        align = "center",
        offset,
        children,
        ...rest
    } = props;
    const plot = useEngineValue(["view"], (engine) => engine.get("view").plot);
    const axisBy = useEngineValue(
        ["view"],
        (engine) => engine.get("view").axisBy,
    );
    const axes = useModelValue((state) => state.axes);
    const format = useChartFormat();
    const text = React.useMemo(
        () =>
            format
                ? (axisId: string | undefined, value: number) =>
                      axisValueText(format, axisBy, axes, axisId, value)
                : undefined,
        [format, axisBy, axes],
    );
    const series = useSeriesOf(target.seriesId);
    // its own size, read after each render: the placement needs it, and a size that changed
    // renders once more before the browser paints. Its content may change size with no render
    // of the tooltip (the app's component, an image, a web font): the element is observed too
    const element = React.useRef<Element | null>(null);
    const [size, setSize] = React.useState<{ width: number; height: number }>(
        NO_SIZE,
    );
    const measure = React.useCallback(() => {
        const box = element.current as HTMLElement | null;
        if (!box) return;
        const width = box.offsetWidth ?? 0;
        const height = box.offsetHeight ?? 0;
        setSize((before) =>
            width === before.width && height === before.height
                ? before
                : { width, height },
        );
    }, []);
    React.useLayoutEffect(measure);
    const attach = React.useCallback(
        (node: Element | null) => {
            element.current = node;
            const Observer = node?.ownerDocument.defaultView?.ResizeObserver;
            if (!node || !Observer) return;
            const observer = new Observer(measure);
            observer.observe(node);
            return () => {
                observer.disconnect();
                if (element.current === node) element.current = null;
            };
        },
        [measure],
    );
    const points = React.useMemo(() => shared ?? [target], [shared, target]);
    // one point: on it. Every series at a place: on the place along the axis the series are
    // laid on, and with the pointer across it
    const anchor = tooltipAnchor(scope, hover, target, series);
    const placed = placeTooltip({
        anchor,
        size,
        bounds: plot,
        side: wanted,
        align,
        // the gap's default is the core's: one default for the part and the function
        ...(offset === undefined ? {} : { offset }),
    });
    const state: ChartTooltipState = {
        target,
        points,
        scope,
        hover,
        plot,
        side: placed.side,
        align: placed.align,
    };
    return useRenderElement("div", rest, {
        state,
        ref: attach,
        props: {
            ...dataAttributes({
                "charts-part": "tooltip",
                "series-id": target.seriesId,
                "series-index": series?.index,
                index: target.index,
                scope,
                side: placed.side,
                align: placed.align,
            }),
            children: (
                <TooltipContext.Provider value={{ state, text }}>
                    {children ? (
                        children(target, state)
                    ) : (
                        <DefaultContent
                            points={points}
                            titled={text !== undefined}
                        />
                    )}
                </TooltipContext.Provider>
            ),
        },
        style: {
            position: "absolute",
            left: 0,
            top: 0,
            transform: `translate(${Math.round(placed.x)}px, ${Math.round(placed.y)}px)`,
            pointerEvents: "none",
        },
    });
}
