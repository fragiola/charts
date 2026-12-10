<script module lang="ts">
    import type { NumberNotation } from "@fragiola/charts/format";

    export interface ChartAxisTickLabelsProps {
        /** a BCP 47 tag or a list of them (default: the runtime's locale) */
        locale?: string | readonly string[] | undefined;
        /** the zone a time axis' dates are written in (default: the axis' own, the chart's) */
        timeZone?: string | undefined;
        /** how a linear or a log axis' numbers are written (default `"standard"`) */
        notation?: NumberNotation | undefined;
    }
</script>

<!--
    @component
    `ChartAxisTickLabels`: `Chart.AxisTicks` with every tick's value formatted by `Intl`, inside
    `Chart.Axis`. Numbers at the precision of their step, dates as lines (the fine part per tick,
    the coarse part where it changes), a band axis' categories as the document names them. The one
    text the adapter renders by itself (a tick's number or date, AGENTS.md rule 4), in the
    `/format` entry because the main entry never imports the formats (rule 8).

    ```svelte
    <Chart.Axis axisId="time">
        <Chart.AxisLine />
        <ChartAxisTickLabels locale="pt-BR" />
    </Chart.Axis>
    ```

    For the app's own tick markup, call `formatAxisTicks` (same entry) and use `Chart.AxisTicks`
    with a `children` snippet.
-->
<script lang="ts">
    import { type AxisTickOptions, formatAxisTicks } from "@fragiola/charts/format";
    import ChartAxisTicks from "../components/chart-axis-ticks.svelte";
    import type { ChartTickFormatter } from "../utils/context.js";

    let { locale, timeZone, notation }: ChartAxisTickLabelsProps = $props();

    const format = $derived.by((): ChartTickFormatter => {
        const given: AxisTickOptions = {
            ...(locale !== undefined ? { locale } : {}),
            ...(timeZone !== undefined ? { timeZone } : {}),
            ...(notation !== undefined ? { notation } : {}),
        };
        return (axis, options) => formatAxisTicks(axis, { ...options, ...given });
    });
</script>

<ChartAxisTicks {format} />
