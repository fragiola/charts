import { type ChartTypes, crosshairLine } from "@fragiola/charts";
import { useEngineValue } from "../composables/internal.ts";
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
import {
    type ChartCrosshairState,
    useCrosshairInjection,
} from "./chart-crosshair.ts";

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

export interface ChartCrosshairLineProps<T extends ChartTypes = ChartTypes>
    extends PrimitiveProps {
    /**
     * the axis the line marks a place on: its dimension is the line's, and its value at the line
     * is in the state. One line per axis draws a crosshair on each
     */
    axisId?: T["axisId"] | undefined;
    /** without an `axisId`: vertical (`"x"`, default) or horizontal (`"y"`) */
    dimension?: "x" | "y" | undefined;
    /**
     * the line goes through the point under the pointer when there is one, and through the middle
     * of the band on a band axis (default); `false`: it follows the pointer
     */
    snap?: boolean | undefined;
}

export type ChartCrosshairLineSlots<T extends ChartTypes = ChartTypes> =
    RenderSlot<ChartCrosshairLineState<T>>;

/**
 * `Chart.CrosshairLine`: a `line` across the plot at the hover: through the point under the
 * pointer, or at the pointer. With an `axisId` it is that axis' line (`data-axis-id`), and its
 * state holds the axis' value there.
 */
export const ChartCrosshairLine: ChartComponent<
    ChartCrosshairLineProps,
    ChartCrosshairLineSlots
> = definePrimitive<ChartCrosshairLineProps, ChartCrosshairLineSlots>(
    "CrosshairLine",
    ["axisId", "dimension", "snap", "as"],
    (props, { attrs, slots }) => {
        const crosshair = useCrosshairInjection("CrosshairLine");
        const axis = useEngineValue(["view"], (engine) =>
            props.axisId === undefined
                ? undefined
                : engine.get("view").axisBy[props.axisId],
        );
        return () => {
            const state = crosshair.value;
            const { hover, plot } = state;
            const dimension = axis.value?.dimension ?? props.dimension ?? "x";
            const { position, value, x1, x2, y1, y2 } = crosshairLine(
                hover,
                plot,
                dimension,
                axis.value,
                props.snap ?? true,
            );
            return renderElement({
                tag: "line",
                as: props.as,
                attrs,
                render: slots.render,
                state: {
                    ...state,
                    axisId: props.axisId,
                    dimension,
                    position,
                    value,
                },
                props: {
                    ...dataAttributes({
                        "charts-part": "crosshair-line",
                        "axis-id": props.axisId,
                        dimension,
                    }),
                    x1,
                    x2,
                    y1,
                    y2,
                },
            });
        };
    },
    { booleans: ["snap"] },
);
