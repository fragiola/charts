<script module lang="ts">
    import type { AxisEdge, ChartTypes } from "@fragiola/charts";
    import type { Snippet } from "svelte";
    import type { ChartAxisState } from "../runes/use-chart-axis.svelte.js";
    import type { SvgPartProps } from "../utils/render.js";

    export type ChartAxisProps<T extends ChartTypes = ChartTypes> = SvgPartProps<
        ChartAxisState<T>,
        SVGGElement
    > & {
        axisId: T["axisId"];
        /** the plot edge it is drawn on (default: `bottom` for x, `start` for y) */
        edge?: AxisEdge | undefined;
        /**
         * the axis' parts: `Chart.AxisLine`, `Chart.AxisTicks`, the app's own title. Without any:
         * a `Chart.AxisLine` and the default `Chart.AxisTicks`, labelled when `Chart.Root` has a
         * `format`
         */
        children?: Snippet | undefined;
    };
</script>

<!--
    @component
    `Chart.Axis`: an axis' `g` on a plot edge (`data-axis-id`, `data-dimension`, `data-edge`,
    `data-zoomed`), around its line and its ticks:

    ```svelte
    <Chart.Axis axisId="time">
        <Chart.AxisLine />
        <Chart.AxisTicks>
            {#snippet children(tick)}…{/snippet}
        </Chart.AxisTicks>
    </Chart.Axis>
    ```

    With no children it draws both itself: `<Chart.Axis axisId="time" />`.
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import { useChartAxis } from "../runes/use-chart-axis.svelte.js";
    import { useChartFormat } from "../runes/use-chart-format.svelte.js";
    import { setAxisContext } from "../utils/axis-context.js";
    import { elementProps, refProps, type RenderedProps } from "../utils/render.js";
    import ChartAxisLine from "./chart-axis-line.svelte";
    import ChartAxisTicks from "./chart-axis-ticks.svelte";

    let {
        axisId,
        edge,
        children,
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartAxisProps<T> = $props();

    const part = useChartAxis<T>(
        () => axisId,
        () => edge,
    );
    const format = useChartFormat();
    setAxisContext({
        get axis() {
            return part.state as ChartAxisState;
        },
    });
    const refs = refProps<SVGGElement>((element) => {
        ref = element;
    });
    const attrs: RenderedProps<SVGGElement> = $derived(
        elementProps({
            rest,
            className,
            style,
            state: part.state,
            own: { ...part.props, "data-charts-part": "axis", ...refs },
        }),
    );
</script>

{#snippet content()}
    {#if children}
        {@render children()}
    {:else}
        <ChartAxisLine />
        <ChartAxisTicks format={format.current?.ticks} />
    {/if}
{/snippet}

{#if render}
    {@render render({ props: attrs, state: part.state, children: content })}
{:else}
    <g {...attrs}>{@render content()}</g>
{/if}
