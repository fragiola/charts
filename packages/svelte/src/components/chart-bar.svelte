<script module lang="ts">
    import type {
        BarOrientation,
        BarRect,
        ChartTypes,
        PointFields,
    } from "@fragiola/charts";
    import type { SvgPartProps } from "../utils/render.js";

    /** A bar's state. */
    export interface ChartBarState<T extends ChartTypes = ChartTypes> {
        readonly bar: BarRect;
        readonly seriesId: T["seriesId"];
        /** its series' place among the document's series, from 1 (`data-series-index`) */
        readonly seriesIndex: number;
        /** which way it grows: `"vertical"`, or `"horizontal"` on a band y axis (`data-orientation`) */
        readonly orientation: BarOrientation;
        /** it is a layer of a stack (`data-stacked`) */
        readonly stacked: boolean;
        /**
         * where a floating bar starts on its value axis (its series' `fields.base`); undefined:
         * it starts at zero, or at its layer below in a stack
         */
        readonly base: number | undefined;
        /** a floating bar ends below its base (`data-decreasing`: a waterfall's negative step) */
        readonly decreasing: boolean;
        /** its point's other values, when its series has fields (`{ base, delta, total }`) */
        readonly fields: PointFields | undefined;
        readonly selected: boolean;
        /** the pointer is over this bar's point */
        readonly hovered: boolean;
    }

    export type ChartBarProps<T extends ChartTypes = ChartTypes> = SvgPartProps<
        ChartBarState<T>,
        SVGRectElement,
        "x" | "y" | "width" | "height"
    > & {
        bar: BarRect;
    };
</script>

<!--
    @component
    `Chart.Bar`: one bar's `rect`, placed by the engine: grouped or stacked, vertical or horizontal,
    as the document says; a floating bar from its series' `fields.base`. `data-negative` marks a
    value under zero, `data-decreasing` a floating bar that ends below its base.
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import { pointFields } from "@fragiola/charts";
    import {
        useEngineValue,
        useModelValue,
        useSeriesOf,
    } from "../runes/internal.svelte.js";
    import { useChartInternal } from "../utils/context.js";
    import {
        dataAttributes,
        elementProps,
        refProps,
        type RenderedProps,
    } from "../utils/render.js";

    let {
        bar,
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartBarProps<T> = $props();

    const internal = useChartInternal();
    const series = useSeriesOf(() => bar.seriesId);
    const selected = useModelValue((state) =>
        state.selection.some(
            (point) =>
                point.seriesId === bar.seriesId && point.index === bar.index,
        ),
    );
    const hovered = useEngineValue(["hover"], (engine) => {
        const target = engine.get("hover")?.target;
        return target?.seriesId === bar.seriesId && target.index === bar.index;
    });
    const refs = refProps<SVGRectElement>((element) => {
        ref = element;
    });
    const partState = $derived.by((): ChartBarState<T> => {
        const view = series.current;
        return {
            bar,
            seriesId: bar.seriesId as T["seriesId"],
            seriesIndex: view?.index ?? 0,
            orientation: view?.orientation ?? "vertical",
            stacked: view?.stack !== undefined,
            base: bar.base,
            decreasing: bar.base !== undefined && bar.value < bar.base,
            fields: pointFields(internal.chart.data.get(bar.seriesId), bar.index),
            selected: selected.current,
            hovered: hovered.current,
        };
    });
    const attrs: RenderedProps<SVGRectElement> = $derived(
        elementProps({
            rest,
            className,
            style,
            state: partState,
            own: {
                ...dataAttributes({
                    "charts-part": "bar",
                    "series-id": bar.seriesId,
                    "series-index": series.current?.index,
                    index: bar.index,
                    orientation: partState.orientation,
                    stacked: partState.stacked,
                    selected: partState.selected,
                    hovered: partState.hovered,
                    negative: bar.value < 0,
                    decreasing: partState.decreasing,
                }),
                x: bar.x,
                y: bar.y,
                width: bar.width,
                height: bar.height,
                ...refs,
            },
        }),
    );
</script>

{#if render}
    {@render render({ props: attrs, state: partState, children: empty })}
{:else}
    <rect {...attrs} />
{/if}

{#snippet empty()}{/snippet}
