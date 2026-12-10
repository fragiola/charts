<script module lang="ts">
    import type { ChartTypes, SeriesView } from "@fragiola/charts";
    import type { ChartSeriesState } from "../runes/use-chart-series.svelte.js";
    import type { SvgPartProps } from "../utils/render.js";

    export type ChartLineProps<T extends ChartTypes = ChartTypes> = SvgPartProps<
        ChartSeriesState<T>,
        SVGPathElement,
        "d"
    > & {
        /** the series (default: the enclosing `Chart.Series` call's) */
        series?: SeriesView<T> | undefined;
        /**
         * which edge it draws: `"value"` (default), the line through the values; `"base"`, an
         * area's lower edge (a range's base, a stacked area's layer below: `data-edge="base"`),
         * empty when the area's base is flat
         */
        edge?: "value" | "base" | undefined;
    };
</script>

<!--
    @component
    `Chart.Line`: the `path` of a series' line (an area's top edge), downsampled, along the series'
    curve (`data-curve`); with `edge="base"`, an area's lower edge. It has no stroke until the app gives one, and it is never filled:
    `fill="none"` is an SVG presentation attribute, the weakest declaration there is, so any CSS
    rule (a class, a `fill-*` utility) overrides it.
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import { useChartSeries } from "../runes/use-chart-series.svelte.js";
    import { elementProps, refProps, type RenderedProps } from "../utils/render.js";

    let {
        series,
        edge = "value",
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartLineProps<T> = $props();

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
                "data-charts-part": "line",
                ...(edge === "base" ? { "data-edge": "base" } : {}),
                d:
                    edge === "base"
                        ? part.state.series.baseLine
                        : part.state.series.line,
                fill: "none",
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
