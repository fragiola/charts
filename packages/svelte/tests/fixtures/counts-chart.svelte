<!--
    The chart of tests/render-counts.test.ts. Each part's `render` snippet counts, under the part's
    name, every new `props` the part gives it (`CountsProbe`: an effect that reads them, so one
    per time the part renders again); each collection's `children` snippet counts, under
    `<name>-item`, every item it creates (an item the collection keeps is not created again).
-->
<script lang="ts">
    import {
        Chart,
        type ChartContextValue,
        type ChartData,
        type ChartDocument,
    } from "../../src/index.js";
    import Capture from "./capture.svelte";
    import { fakeHost } from "./chart.js";
    import CountsProbe from "./counts-probe.svelte";

    let {
        document,
        data,
        counted,
        capture,
    }: {
        document: ChartDocument;
        data: ChartData;
        /**
         * called once per counted run, with its name: a function, not the test's record, since a
         * component's props are reactive and a record read here would make every counter depend
         * on every other
         */
        counted: (name: string) => void;
        capture?: ((chart: ChartContextValue) => void) | undefined;
    } = $props();

    const host = fakeHost();
    /** Counts one item created under `name`; renders nothing. */
    const count = (name: string): undefined => {
        counted(name);
        return undefined;
    };
</script>

<Chart.Root {document} {data} {host} insets={{ start: 40, bottom: 20 }}>
    <Chart.Plot>
        <Chart.Series>
            {#snippet children(series)}
                {(count("series-item"), "")}
                {#if series.kind === "bar"}
                    <Chart.Bars>
                        {#snippet children(bar)}
                            {(count("bar-item"), "")}
                            <Chart.Bar {bar}>
                                {#snippet render({ props })}
                                    <rect {...props}></rect>
                                    <CountsProbe name="bar" value={props} {counted} />
                                {/snippet}
                            </Chart.Bar>
                        {/snippet}
                    </Chart.Bars>
                {:else}
                    <Chart.Line>
                        {#snippet render({ props })}
                            <path {...props}></path>
                                    <CountsProbe name="line" value={props} {counted} />
                        {/snippet}
                    </Chart.Line>
                {/if}
            {/snippet}
        </Chart.Series>
        <Chart.Axis axisId="x">
            {#snippet render({ props, children })}
                <g {...props}><CountsProbe name="axis" value={props} {counted} />{@render children()}</g>
            {/snippet}
            <Chart.AxisTicks>
                {#snippet children(tick)}
                    {(count("tick-item"), "")}
                    <Chart.AxisTick {tick} />
                {/snippet}
            </Chart.AxisTicks>
        </Chart.Axis>
        <Chart.Crosshair>
            {#snippet render({ props, children })}
                <g {...props}><CountsProbe name="crosshair" value={props} {counted} />{@render children()}</g>
            {/snippet}
        </Chart.Crosshair>
    </Chart.Plot>
    <Chart.Tooltip>
        {#snippet render({ props, children })}
            <div {...props}><CountsProbe name="tooltip" value={props} {counted} />{@render children()}</div>
        {/snippet}
    </Chart.Tooltip>
    <Chart.Legend>
        {#snippet render({ props, children })}
            <div {...props}><CountsProbe name="legend" value={props} {counted} />{@render children()}</div>
        {/snippet}
        {#snippet children(entry)}
            {(count("legend-item"), "")}
            <Chart.LegendItem seriesId={entry.id} />
        {/snippet}
    </Chart.Legend>
    {#if capture}<Capture {capture} />{/if}
</Chart.Root>
