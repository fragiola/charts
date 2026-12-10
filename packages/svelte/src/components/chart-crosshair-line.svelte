<script module lang="ts">
    import type { ChartTypes } from "@fragiola/charts";
    import type { SvgPartProps } from "../utils/render.js";
    import type { ChartCrosshairState } from "./chart-crosshair.svelte";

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
             * the axis the line marks a place on: its dimension is the line's, and its value at
             * the line is in the state. One line per axis draws a crosshair on each
             */
            axisId?: T["axisId"] | undefined;
            /** without an `axisId`: vertical (`"x"`, default) or horizontal (`"y"`) */
            dimension?: "x" | "y" | undefined;
            /**
             * the line goes through the point under the pointer when there is one, and through
             * the middle of the band on a band axis (default); `false`: it follows the pointer
             */
            snap?: boolean | undefined;
        };
</script>

<!--
    @component
    `Chart.CrosshairLine`: a `line` across the plot at the hover: through the point under the
    pointer, or at the pointer. With an `axisId` it is that axis' line (`data-axis-id`), and its
    state holds the axis' value there. Inside `Chart.Crosshair`.
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import { crosshairLine } from "@fragiola/charts";
    import { useEngineValue } from "../runes/internal.svelte.js";
    import { useCrosshairContext } from "../utils/crosshair-context.js";
    import {
        dataAttributes,
        elementProps,
        refProps,
        type RenderedProps,
    } from "../utils/render.js";

    let {
        axisId,
        dimension: given = "x",
        snap = true,
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartCrosshairLineProps<T> = $props();

    const crosshair = useCrosshairContext("CrosshairLine");
    const axis = useEngineValue(["view"], (engine) =>
        axisId === undefined
            ? undefined
            : engine.get("view").axisBy[axisId as string],
    );
    const dimension = $derived(axis.current?.dimension ?? given);
    const line = $derived(
        crosshairLine(
            crosshair.state.hover,
            crosshair.state.plot,
            dimension,
            axis.current,
            snap,
        ),
    );
    const partState = $derived({
        ...crosshair.state,
        axisId,
        dimension,
        position: line.position,
        value: line.value,
    } as ChartCrosshairLineState<T>);
    const refs = refProps<SVGLineElement>((element) => {
        ref = element;
    });
    const attrs: RenderedProps<SVGLineElement> = $derived(
        elementProps({
            rest,
            className,
            style,
            state: partState,
            own: {
                ...dataAttributes({
                    "charts-part": "crosshair-line",
                    "axis-id": axisId as string | undefined,
                    dimension,
                }),
                x1: line.x1,
                x2: line.x2,
                y1: line.y1,
                y2: line.y2,
                ...refs,
            },
        }),
    );
</script>

{#if render}
    {@render render({ props: attrs, state: partState, children: empty })}
{:else}
    <line {...attrs} />
{/if}

{#snippet empty()}{/snippet}
