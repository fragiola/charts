<script module lang="ts">
    import type { ChartTypes, HoverTarget } from "@fragiola/charts";
    import type { SvgPartProps } from "../utils/render.js";
    import type { ChartCrosshairState } from "./chart-crosshair.svelte";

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
            point?: HoverTarget<T> | undefined;
        };
</script>

<!--
    @component
    `Chart.CrosshairMarker`: a `circle` on a hovered point (none without one). Its radius is the `r`
    attribute, 4 until the app gives its own, as a prop or in CSS. Inside `Chart.Crosshair`.
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import { useSeriesOf } from "../runes/internal.svelte.js";
    import { useCrosshairContext } from "../utils/crosshair-context.js";
    import {
        dataAttributes,
        elementProps,
        refProps,
        type RenderedProps,
    } from "../utils/render.js";

    let {
        point,
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartCrosshairMarkerProps<T> = $props();

    const crosshair = useCrosshairContext("CrosshairMarker");
    const target = $derived(
        (point as HoverTarget | undefined) ?? crosshair.state.hover.target,
    );
    const series = useSeriesOf(() => target?.seriesId);
    const partState = $derived({
        ...crosshair.state,
        point: target as HoverTarget,
        seriesIndex: series.current?.index ?? 0,
    } as ChartCrosshairMarkerState<T>);
    const refs = refProps<SVGCircleElement>((element) => {
        ref = element;
    });
    const attrs: RenderedProps<SVGCircleElement> = $derived(
        elementProps({
            rest,
            className,
            style,
            state: partState,
            own: {
                ...dataAttributes({
                    "charts-part": "crosshair-marker",
                    "series-id": target?.seriesId,
                    "series-index": series.current?.index,
                    index: target?.index,
                }),
                cx: target?.px ?? 0,
                cy: target?.py ?? 0,
                r: 4,
                ...refs,
            },
        }),
    );
</script>

{#if target}
    {#if render}
        {@render render({ props: attrs, state: partState, children: empty })}
    {:else}
        <circle {...attrs} />
    {/if}
{/if}

{#snippet empty()}{/snippet}
