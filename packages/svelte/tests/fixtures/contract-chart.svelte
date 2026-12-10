<!--
    The charts of tests/contract.test.ts: one `scene` of the primitive contract, its chart handed
    to the test through `capture`.

    - `bare`: every part that draws over LINES, each bare (no class, no style, no text);
    - `defaults`: the default structure of rows and series, with no snippet;
    - `styled`: `class` and `style` as values and as functions of the state, under the structure;
    - `render`: the `render` snippet of the root and of a line;
    - `wired`: `bind:ref`, an attachment, a composed handler and an attribute given `undefined`.
-->
<script lang="ts">
    import type { Attachment } from "svelte/attachments";
    import {
        Chart,
        type ChartContextValue,
        type ChartFormat,
        type SeriesSpec,
    } from "../../src/index.js";
    import Capture from "./capture.svelte";
    import { createData, fakeHost, LINES } from "./chart.js";

    let {
        scene,
        format,
        rows = [],
        series = [],
        refs = {},
        attached = [],
        clicked,
        capture,
    }: {
        scene: "bare" | "defaults" | "styled" | "render" | "wired";
        format?: ChartFormat | undefined;
        rows?: readonly object[];
        series?: readonly SeriesSpec[];
        refs?: { plot?: SVGSVGElement | null | undefined; line?: Element | null | undefined };
        attached?: Element[];
        clicked?: ((seriesId: string) => void) | undefined;
        capture?: ((chart: ChartContextValue) => void) | undefined;
    } = $props();

    const data = createData();
    const host = fakeHost();
    const attachment: Attachment = (element) => {
        attached.push(element);
    };
    let plot: SVGSVGElement | null | undefined = $state();
    let line: SVGPathElement | null | undefined = $state();
    $effect(() => {
        refs.plot = plot;
        refs.line = line;
    });
</script>

{#if scene === "bare"}
    <Chart.Root document={LINES} {data} {host} insets={{ start: 40, bottom: 20 }}>
        <Chart.Plot>
            <Chart.Layer />
            <Chart.Gridlines axisId="y" />
            <Chart.Series>
                {#snippet children()}
                    <Chart.Line />
                {/snippet}
            </Chart.Series>
            <Chart.Axis axisId="x">
                <Chart.AxisLine />
            </Chart.Axis>
            <Chart.Axis axisId="y">
                <Chart.AxisLine />
                <Chart.AxisTicks>
                    {#snippet children(tick)}
                        <Chart.AxisTick {tick}>
                            <Chart.AxisTickMark />
                            <Chart.AxisTickLabel />
                        </Chart.AxisTick>
                    {/snippet}
                </Chart.AxisTicks>
            </Chart.Axis>
            <Chart.Axis axisId="x" edge="top">
                <Chart.AxisTicks />
            </Chart.Axis>
            <Chart.Crosshair scope="axis">
                {#snippet children()}
                    <Chart.CrosshairLine axisId="x" />
                    <Chart.CrosshairLine axisId="y" />
                    <Chart.CrosshairMarker />
                {/snippet}
            </Chart.Crosshair>
            <Chart.SelectedPoints />
            <Chart.Marks />
            <Chart.Guides />
            <Chart.FocusIndicator />
            <Chart.Brush />
            <Chart.BrushHandle edge="start" />
            <Chart.BrushHandle edge="end" />
        </Chart.Plot>
        <Chart.Tooltip scope="axis">
            {#snippet children()}{/snippet}
        </Chart.Tooltip>
        <Chart.Empty />
        <Chart.Legend>
            {#snippet children(entry)}
                <Chart.LegendItem seriesId={entry.id} />
            {/snippet}
        </Chart.Legend>
        <Chart.LiveRegion format={() => ""} />
        {#if capture}<Capture {capture} />{/if}
    </Chart.Root>
{:else if scene === "defaults"}
    <Chart.Root {rows} {series} {host} {format}>
        <Chart.Plot>
            <Chart.Series />
            <Chart.Axis axisId="x" />
            <Chart.Axis axisId="y" />
        </Chart.Plot>
        <Chart.Legend />
        <Chart.Tooltip scope="axis" />
        {#if capture}<Capture {capture} />{/if}
    </Chart.Root>
{:else if scene === "styled"}
    <Chart.Root
        document={LINES}
        {data}
        {host}
        class="chart"
        style={{ position: "static", color: "red" }}
    >
        <Chart.Plot class="plot" style="width: 50%; opacity: 0.9">
            <Chart.Series itemClass={(state) => `series-${state.seriesId}`}>
                {#snippet children()}
                    <Chart.Line
                        class={(state) => ["line", { second: state.seriesIndex === 2 }]}
                        style={(state) => (state.seriesId === "b" ? "opacity: 0.5" : { strokeWidth: 2 })}
                    />
                {/snippet}
            </Chart.Series>
            <Chart.Gridlines axisId="y" lineClass="grid" />
        </Chart.Plot>
        {#if capture}<Capture {capture} />{/if}
    </Chart.Root>
{:else if scene === "render"}
    <Chart.Root document={LINES} {data} {host} id="mine">
        {#snippet render({ props, state, children })}
            <div {...props} data-own-zoomed={String(state.zoomed)}>{@render children()}</div>
        {/snippet}
        <Chart.Plot>
            <Chart.Series>
                {#snippet children()}
                    <Chart.Line>
                        {#snippet render({ props, state })}
                            <path {...props} data-dashed={state.seriesId === "b" ? "" : undefined}></path>
                        {/snippet}
                    </Chart.Line>
                {/snippet}
            </Chart.Series>
        </Chart.Plot>
        {#if capture}<Capture {capture} />{/if}
    </Chart.Root>
{:else}
    <Chart.Root document={LINES} {data} {host}>
        <Chart.Plot bind:ref={plot} role={undefined} {@attach attachment}>
            <Chart.Series>
                {#snippet children()}
                    <Chart.Line bind:ref={line} />
                {/snippet}
            </Chart.Series>
        </Chart.Plot>
        <Chart.Legend>
            {#snippet children(entry)}
                <Chart.LegendItem seriesId={entry.id} onclick={() => clicked?.(entry.id)} />
            {/snippet}
        </Chart.Legend>
        {#if capture}<Capture {capture} />{/if}
    </Chart.Root>
{/if}
