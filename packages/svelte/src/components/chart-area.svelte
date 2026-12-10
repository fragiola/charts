<script module lang="ts">
    import type { ChartTypes, SeriesView } from "@fragiola/charts";
    import type { ChartSeriesState } from "../runes/use-chart-series.svelte.js";
    import type { SvgPartProps } from "../utils/render.js";

    export type ChartAreaProps<T extends ChartTypes = ChartTypes> = SvgPartProps<
        ChartSeriesState<T>,
        SVGPathElement,
        "d"
    > & {
        /** the series (default: the enclosing `Chart.Series` call's) */
        series?: SeriesView<T> | undefined;
    };
</script>

<!--
    @component
    `Chart.Area`: an area series' filled `path`, the downsampled line closed down to zero (a stacked
    area: down to the layer below, `data-stacked`). Its outline is a `Chart.Line` beside it in the
    same series, so the stroke follows the top edge only. Unstyled.
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import { useChartSeries } from "../runes/use-chart-series.svelte.js";
    import { elementProps, refProps, type RenderedProps } from "../utils/render.js";

    let {
        series,
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartAreaProps<T> = $props();

    const part = useChartSeries<T>(() => series);
    const refs = refProps<SVGPathElement>((element) => {
        ref = element;
    });
    const attrs: RenderedProps<SVGPathElement> = $derived(
        elementProps({
            rest,
            className,
            style,
            state: part.state,
            own: {
                ...part.props,
                "data-charts-part": "area",
                d: part.state.series.path,
                ...refs,
            },
        }),
    );
</script>

{#if render}
    {@render render({ props: attrs, state: part.state, children: empty })}
{:else}
    <path {...attrs} />
{/if}

{#snippet empty()}{/snippet}
