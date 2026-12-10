import {
    type ChartPointDatum,
    type ChartTypes,
    type PointShape,
    pointShapePath,
} from "@fragiola/charts";
import {
    useEngineValue,
    useModelValue,
    useSeriesOf,
} from "../composables/internal.ts";
import {
    type ChartComponent,
    definePrimitive,
    type PrimitiveProps,
} from "../utils/primitive.ts";
import {
    dataAttributes,
    type RenderSlot,
    renderElement,
} from "../utils/render.ts";

/** A point's state. */
export interface ChartPointState<T extends ChartTypes = ChartTypes> {
    readonly point: ChartPointDatum<T>;
    /** its series' place among the document's series, from 1 (`data-series-index`) */
    readonly seriesIndex: number;
    readonly selected: boolean;
    readonly hovered: boolean;
}

export interface ChartPointProps<T extends ChartTypes = ChartTypes>
    extends PrimitiveProps {
    point: ChartPointDatum<T>;
    /**
     * the point's shape (default `"circle"`): the cue beside colour that tells one series'
     * points from another's. Another shape is a `path` as wide as `2 × r`, with `data-shape`
     */
    shape?: PointShape | undefined;
}

export type ChartPointSlots<T extends ChartTypes = ChartTypes> = RenderSlot<
    ChartPointState<T>
>;

/**
 * `Chart.Point`: a point's `circle` at its pixels. Its radius is the `r` attribute, 3 until the
 * app gives its own (`r="5"`, or CSS `r: 5px`). A bubble's (a sized scatter's point) is its own
 * radius, `point.r`, until the app gives another. With a `shape` that is not a circle it is a
 * `path` of that shape instead, sized by the `r` attribute alone (a bubble's: its own).
 */
export const ChartPoint: ChartComponent<ChartPointProps, ChartPointSlots> =
    definePrimitive<ChartPointProps, ChartPointSlots>(
        "Point",
        ["point", "shape", "as"],
        (props, { attrs, slots }) => {
            const series = useSeriesOf(() => props.point.seriesId);
            const selected = useModelValue((state) =>
                state.selection.some(
                    (entry) =>
                        entry.seriesId === props.point.seriesId &&
                        entry.index === props.point.index,
                ),
            );
            const hovered = useEngineValue(["hover"], (engine) => {
                const target = engine.get("hover")?.target;
                return (
                    target?.seriesId === props.point.seriesId &&
                    target.index === props.point.index
                );
            });
            return () => {
                const { point } = props;
                const shape = props.shape ?? "circle";
                // a bubble's own radius until the app's
                const fallback = point.r ?? 3;
                const state: ChartPointState = {
                    point,
                    seriesIndex: series.value?.index ?? 0,
                    selected: selected.value,
                    hovered: hovered.value,
                };
                const attributes = dataAttributes({
                    "charts-part": "point",
                    "series-id": point.seriesId,
                    "series-index": series.value?.index,
                    index: point.index,
                    shape: shape === "circle" ? undefined : shape,
                    selected: state.selected,
                    hovered: state.hovered,
                });
                if (shape === "circle") {
                    return renderElement({
                        tag: "circle",
                        as: props.as,
                        attrs,
                        render: slots.render,
                        state,
                        props: {
                            ...attributes,
                            cx: point.px,
                            cy: point.py,
                            r: fallback,
                        },
                    });
                }
                const { r, ...shaped } = attrs;
                const radius = Number(r ?? fallback);
                return renderElement({
                    tag: "path",
                    as: props.as,
                    attrs: shaped,
                    render: slots.render,
                    state,
                    props: {
                        ...attributes,
                        d: pointShapePath(
                            shape,
                            point.px,
                            point.py,
                            (Number.isFinite(radius) ? radius : fallback) * 2,
                        ),
                    },
                });
            };
        },
    );
