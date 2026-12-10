import { computed, Directive, input, type Signal } from "@angular/core";
import { type ChartTypes, crosshairLine } from "@fragiola/charts";
import {
    type ChartCrosshairState,
    injectCrosshair,
} from "../inject/crosshair-token.ts";
import { engineValue, injectChartInternal } from "../inject/internal.ts";
import {
    attributeValues,
    bindAttributes,
    dataAttributes,
} from "../utils/bind-attributes.ts";
import { injectHost, optionalBoolean } from "../utils/host.ts";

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

/**
 * `[chartCrosshairLine]`: a `line` (the app's) across the plot at the hover, inside
 * `[chartCrosshair]`: through the point under the pointer, or at the pointer. With an `axisId` it
 * is that axis' line (`data-axis-id`), and its state holds the axis' value there.
 */
@Directive({ selector: "[chartCrosshairLine]", exportAs: "chartCrosshairLine" })
export class ChartCrosshairLine<T extends ChartTypes = ChartTypes> {
    /**
     * the axis the line marks a place on: its dimension is the line's, and its value at the line
     * is in the state. One line per axis draws a crosshair on each
     */
    readonly axisId = input<T["axisId"] | undefined>();
    /** without an `axisId`: vertical (`"x"`, default) or horizontal (`"y"`) */
    readonly dimension = input<"x" | "y" | undefined>();
    /**
     * the line goes through the point under the pointer when there is one, and through the middle
     * of the band on a band axis (default); `false`: it follows the pointer
     */
    readonly snap = input<boolean | undefined, unknown>(undefined, {
        transform: optionalBoolean,
    });
    /** the line's state, null while nothing is hovered */
    readonly state: Signal<ChartCrosshairLineState<T> | null>;

    constructor() {
        const element = injectHost<SVGLineElement>();
        const internal = injectChartInternal();
        const crosshair = injectCrosshair("chartCrosshairLine");
        const axis = engineValue(internal, ["view"], (engine) => {
            const id = this.axisId() as string | undefined;
            return id === undefined ? undefined : engine.get("view").axisBy[id];
        });
        const line = computed(() => {
            const state = crosshair();
            if (!state) return null;
            const dimension = axis()?.dimension ?? this.dimension() ?? "x";
            return {
                state,
                dimension,
                line: crosshairLine(
                    state.hover,
                    state.plot,
                    dimension,
                    axis(),
                    this.snap() ?? true,
                ),
            };
        });
        this.state = computed(() => {
            const drawn = line();
            if (!drawn) return null;
            return {
                ...drawn.state,
                axisId: this.axisId() as string | undefined,
                dimension: drawn.dimension,
                position: drawn.line.position,
                value: drawn.line.value,
            };
        }) as unknown as Signal<ChartCrosshairLineState<T> | null>;
        bindAttributes(element, () => {
            const drawn = line();
            if (!drawn) return {};
            const { x1, x2, y1, y2 } = drawn.line;
            return {
                ...dataAttributes({
                    "charts-part": "crosshair-line",
                    "axis-id": this.axisId() as string | undefined,
                    dimension: drawn.dimension,
                }),
                ...attributeValues({ x1, x2, y1, y2 }),
            };
        });
    }
}
