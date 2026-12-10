<script module lang="ts">
    import type {
        ChartTypes,
        HoverTarget,
        PointValues,
        SeriesKind,
    } from "@fragiola/charts";
    import type { Snippet } from "svelte";
    import type { HtmlPartProps } from "../utils/render.js";
    import type { ChartTooltipState } from "./chart-tooltip.svelte";

    /** A tooltip item's state: its point, its series and the values its series shows. */
    export interface ChartTooltipItemState<T extends ChartTypes = ChartTypes> {
        readonly point: HoverTarget<T>;
        /** its series' place among the document's series, from 1 (`data-series-index`) */
        readonly seriesIndex: number | undefined;
        /** what its series draws (`data-kind`) */
        readonly kind: SeriesKind | undefined;
        /** the point is the tooltip's target, the one it is anchored on (`data-target`) */
        readonly target: boolean;
        /** its place, its value and the other values its series draws (`pointValues`) */
        readonly values: PointValues<T>;
        readonly tooltip: ChartTooltipState<T>;
    }

    export type ChartTooltipItemProps<T extends ChartTypes = ChartTypes> =
        HtmlPartProps<ChartTooltipItemState<T>, HTMLDivElement> & {
            /** the point it is for: one of the tooltip's `state.points` */
            point: HoverTarget<T>;
            /**
             * its content: `Chart.TooltipMarker`, `Chart.TooltipLabel`, `Chart.TooltipValue`, the
             * app's own. Without children: a marker, the series' id, and its values when the root
             * has a `format` (the value, then a `Chart.TooltipValue` per field its series shows)
             */
            children?: Snippet | undefined;
        };
</script>

<!--
    @component
    `Chart.TooltipItem`: a `div` for one point of a `Chart.Tooltip` (`data-series-id`,
    `data-series-index`, `data-kind`, and `data-target` on the point the tooltip is anchored on).
    Inside the tooltip; its marker, label and values are parts that read its point.
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import { pointValues } from "@fragiola/charts";
    import { useSeriesOf } from "../runes/internal.svelte.js";
    import {
        dataAttributes,
        elementProps,
        refProps,
        type RenderedProps,
    } from "../utils/render.js";
    import {
        setTooltipItemContext,
        useTooltipContext,
    } from "../utils/tooltip-context.js";
    import ChartTooltipLabel from "./chart-tooltip-label.svelte";
    import ChartTooltipMarker from "./chart-tooltip-marker.svelte";
    import ChartTooltipValue from "./chart-tooltip-value.svelte";

    let {
        point,
        children,
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartTooltipItemProps<T> = $props();

    const tooltip = useTooltipContext("TooltipItem");
    const series = useSeriesOf(() => point.seriesId as string);
    const partState = $derived.by(
        (): ChartTooltipItemState<T> =>
            ({
                point,
                seriesIndex: series.current?.index,
                kind: series.current?.kind,
                target: point.seriesId === tooltip.state.target.seriesId,
                values: pointValues(point as HoverTarget, series.current),
                tooltip: tooltip.state,
            }) as unknown as ChartTooltipItemState<T>,
    );
    setTooltipItemContext({
        get state() {
            return partState as unknown as ChartTooltipItemState;
        },
    });
    const refs = refProps<HTMLDivElement>((element) => {
        ref = element;
    });
    const attrs: RenderedProps<HTMLDivElement> = $derived(
        elementProps({
            rest,
            className,
            style,
            state: partState,
            own: {
                ...dataAttributes({
                    "charts-part": "tooltip-item",
                    "series-id": point.seriesId as string,
                    "series-index": partState.seriesIndex,
                    kind: partState.kind,
                    target: partState.target,
                }),
                ...refs,
            },
        }),
    );
</script>

{#snippet content()}
    {#if children}
        {@render children()}
    {:else}
        <ChartTooltipMarker />
        <ChartTooltipLabel />
        {#if tooltip.text}
            <ChartTooltipValue />
            {#each partState.values.fields as field (field.field)}
                <ChartTooltipValue field={field.field} />
            {/each}
        {/if}
    {/if}
{/snippet}

{#if render}
    {@render render({ props: attrs, state: partState, children: content })}
{:else}
    <div {...attrs}>{@render content()}</div>
{/if}
