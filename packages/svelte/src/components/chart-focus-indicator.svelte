<script module lang="ts">
    import type {
        ChartTypes,
        FocusTarget,
        PlotRect,
        SeriesFocusTarget,
    } from "@fragiola/charts";
    import type { SvgPartProps } from "../utils/render.js";

    /**
     * The focus indicator's state: what is focused (a point, or a series: `level`) and the plot.
     * On a point `target` is the point and its pixels; on a series it is the series and the box
     * its data takes in the plot.
     */
    export type ChartFocusIndicatorState<T extends ChartTypes = ChartTypes> = {
        /** the focused series' place among the document's series, from 1 (`data-series-index`) */
        readonly seriesIndex: number;
        readonly plot: PlotRect;
    } & (
        | { readonly level: "point"; readonly target: FocusTarget<T> }
        | { readonly level: "series"; readonly target: SeriesFocusTarget<T> }
    );

    export type ChartFocusIndicatorProps<T extends ChartTypes = ChartTypes> =
        SvgPartProps<
            ChartFocusIndicatorState<T>,
            SVGCircleElement | SVGRectElement,
            "cx" | "cy" | "x" | "y" | "width" | "height"
        >;
</script>

<!--
    @component
    `Chart.FocusIndicator`: the keyboard's focus inside the plot, rendered while the plot has the
    keyboard focus (`:focus-visible`). On a point it is a `circle` on the point, while the point is
    in view; on a series it is a `rect` around the box the series' data takes in the plot.
    `data-level` says which (`point`, `series`), with `data-series-id`, `data-series-index` and,
    for a point, `data-index`. Inside `Chart.Plot`, over the marks; its look is the app's (`class`;
    a circle's radius is the `r` attribute, 5, or a focused bubble's own radius, until the app's
    prop or CSS `r`).
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import { useEngineValue, useSeriesOf } from "../runes/internal.svelte.js";
    import {
        dataAttributes,
        elementProps,
        refProps,
        type RenderedProps,
    } from "../utils/render.js";

    let {
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartFocusIndicatorProps<T> = $props();

    const visible = useEngineValue(["focus"], (engine) =>
        engine.is("focus-visible"),
    );
    const point = useEngineValue(["view", "focus"], (engine) =>
        engine.get("focused-point"),
    );
    const series = useEngineValue(["view", "focus"], (engine) =>
        engine.get("focused-series"),
    );
    const plot = useEngineValue(["view"], (engine) => engine.get("view").plot);
    const shown = $derived.by(() => {
        if (!visible.current) return null;
        const onPoint = point.current;
        if (onPoint?.inPlot) return { point: onPoint, series: undefined };
        if (series.current) return { point: undefined, series: series.current };
        return null;
    });
    const target = $derived(shown?.point ?? shown?.series);
    const seriesOf = useSeriesOf(() => target?.seriesId);
    const partState = $derived.by((): ChartFocusIndicatorState<T> | null => {
        if (!shown) return null;
        const seriesIndex = seriesOf.current?.index ?? 0;
        return (
            shown.point
                ? {
                      level: "point",
                      target: shown.point,
                      seriesIndex,
                      plot: plot.current,
                  }
                : {
                      level: "series",
                      target: shown.series,
                      seriesIndex,
                      plot: plot.current,
                  }
        ) as ChartFocusIndicatorState<T>;
    });
    const refs = refProps<SVGCircleElement | SVGRectElement>((element) => {
        ref = element;
    });
    const attrs: Record<string, unknown> | null = $derived.by(() => {
            if (!shown || !partState || !target) return null;
            const shared = {
                "charts-part": "focus-indicator",
                level: shown.point ? "point" : "series",
                "series-id": target.seriesId,
                "series-index": partState.seriesIndex || undefined,
            };
            const own = shown.point
                ? {
                      ...dataAttributes({ ...shared, index: shown.point.index }),
                      cx: shown.point.px,
                      cy: shown.point.py,
                      r: shown.point.r ?? 5,
                      "pointer-events": "none",
                  }
                : {
                      ...dataAttributes(shared),
                      x: shown.series?.x,
                      y: shown.series?.y,
                      width: shown.series?.width,
                      height: shown.series?.height,
                      "pointer-events": "none",
                  };
            return elementProps({
                rest,
                className,
                style,
                state: partState,
                own: { ...own, ...refs },
            }) as Record<string, unknown>;
        });
</script>

{#if partState && attrs}
    {#if render}
        {@render render({
            props: attrs as RenderedProps<SVGCircleElement | SVGRectElement>,
            state: partState,
            children: empty,
        })}
    {:else if partState.level === "point"}
        <circle {...attrs as RenderedProps<SVGCircleElement>} />
    {:else}
        <rect {...attrs as RenderedProps<SVGRectElement>} />
    {/if}
{/if}

{#snippet empty()}{/snippet}
