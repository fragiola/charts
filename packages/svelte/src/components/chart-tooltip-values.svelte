<!--
    @component
    @internal The content of a `Chart.Tooltip` with no children: structure, the series' ids and the
    values the root's `format` writes (`axisValueText`; a range's `base` in a second
    `tooltip-value`, with `data-field`). No word of the library's.
-->
<script lang="ts">
    import {
        axisValueText,
        type HoverTarget,
        pointValues,
    } from "@fragiola/charts";
    import { useEngineValue, useModelValue } from "../runes/internal.svelte.js";
    import { useChartFormat } from "../runes/use-chart-format.svelte.js";
    import { dataAttributes } from "../utils/render.js";
    import type { ChartTooltipState } from "./chart-tooltip.svelte";

    let { state }: { state: ChartTooltipState } = $props();

    const format = useChartFormat();
    const view = useEngineValue(["view"], (engine) => engine.get("view"));
    const axes = useModelValue((current) => current.axes);
    const seriesOf = (point: HoverTarget) =>
        view.current.series.find((entry) => entry.seriesId === point.seriesId);
    const write = (axisId: string | undefined, value: number): string =>
        axisValueText(
            format.current,
            view.current.axisBy,
            axes.current,
            axisId,
            value,
        );
    const place = $derived(pointValues(state.target, seriesOf(state.target)));
</script>

{#if format.current}
    <div data-charts-part="tooltip-title">
        {write(place.alongAxisId, place.along)}
    </div>
{/if}
{#each state.points as point (point.seriesId)}
    {@const series = seriesOf(point)}
    {@const values = pointValues(point, series)}
    <div
        {...dataAttributes({
            "charts-part": "tooltip-item",
            "series-id": point.seriesId,
            "series-index": series?.index,
            kind: series?.kind,
            target: point.seriesId === state.target.seriesId,
        })}
    >
        <span data-charts-part="tooltip-marker" aria-hidden="true"></span>
        <span data-charts-part="tooltip-label">{point.seriesId}</span>
        {#if format.current}
            <span data-charts-part="tooltip-value"
                >{write(values.valueAxisId, values.value)}</span
            >
            {#each values.fields as field (field.field)}
                <span data-charts-part="tooltip-value" data-field={field.field}
                    >{write(field.axisId, field.value)}</span
                >
            {/each}
        {/if}
    </div>
{/each}
