<!--
    @component
    @internal One series' `g` (`data-charts-part="series"`) inside `Chart.Series`, around the app's
    `children` snippet for it, or the bare part of its kind: a `Chart.Line`, a `Chart.Area` under
    its `Chart.Line`, `Chart.Bars`, `Chart.Points`, or a rule's `Chart.Rules` under its
    `Chart.Points` (a layout's series has none).
-->
<script lang="ts">
    import type { SeriesView } from "@fragiola/charts";
    import type { Snippet } from "svelte";
    import type { ClassValue } from "svelte/elements";
    import {
        type ChartSeriesState,
        useChartSeries,
    } from "../runes/use-chart-series.svelte.js";
    import { setSeriesContext } from "../utils/context.js";
    import { elementProps } from "../utils/render.js";
    import ChartArea from "./chart-area.svelte";
    import ChartBars from "./chart-bars.svelte";
    import ChartLine from "./chart-line.svelte";
    import ChartPoints from "./chart-points.svelte";
    import ChartRules from "./chart-rules.svelte";

    let {
        series,
        itemClass,
        draw,
    }: {
        series: SeriesView;
        itemClass?:
            | ClassValue
            | ((state: ChartSeriesState) => ClassValue)
            | null
            | undefined;
        draw?: Snippet<[SeriesView]> | undefined;
    } = $props();

    setSeriesContext({
        get series() {
            return series;
        },
    });
    const part = useChartSeries(() => series);
    const attrs = $derived(
        elementProps<ChartSeriesState, SVGGElement>({
            rest: {},
            className: itemClass,
            state: part.state,
            own: { ...part.props, "data-charts-part": "series" },
        }),
    );
</script>

<g {...attrs}>
    {#if draw}
        {@render draw(series)}
    {:else if series.kind === "line"}
        <ChartLine />
    {:else if series.kind === "area"}
        <ChartArea />
        <ChartLine />
    {:else if series.kind === "bar"}
        <ChartBars />
    {:else if series.kind === "scatter"}
        <ChartPoints />
    {:else if series.kind === "rule"}
        <ChartRules />
        <ChartPoints />
    {/if}
</g>
