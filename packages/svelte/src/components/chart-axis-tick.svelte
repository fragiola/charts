<script module lang="ts">
    import type { ChartTypes, Tick } from "@fragiola/charts";
    import type { Snippet } from "svelte";
    import type { ChartAxisState } from "../runes/use-chart-axis.svelte.js";
    import type { SvgPartProps } from "../utils/render.js";

    /** A tick's state. */
    export interface ChartAxisTickState<T extends ChartTypes = ChartTypes> {
        readonly tick: Tick;
        readonly axis: ChartAxisState<T>;
    }

    export type ChartAxisTickProps<T extends ChartTypes = ChartTypes> =
        SvgPartProps<ChartAxisTickState<T>, SVGGElement, "transform"> & {
            tick: Tick;
            /** the tick's mark and label: `Chart.AxisTickMark`, `Chart.AxisTickLabel`, the app's own */
            children?: Snippet | undefined;
        };
</script>

<!--
    @component
    `Chart.AxisTick`: a `g` moved to the tick, on the axis' edge (`data-edge` on the axis says
    which). Draw its mark and text from `0, 0`, or use `Chart.AxisTickMark` and
    `Chart.AxisTickLabel`, which point away from the plot by themselves.
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import {
        setAxisTickContext,
        useAxisContext,
    } from "../utils/axis-context.js";
    import {
        dataAttributes,
        elementProps,
        refProps,
        type RenderedProps,
    } from "../utils/render.js";

    let {
        tick,
        children,
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartAxisTickProps<T> = $props();

    const context = useAxisContext("AxisTick");
    const partState = $derived<ChartAxisTickState<T>>({
        tick,
        axis: context.axis as ChartAxisState<T>,
    });
    setAxisTickContext({
        get state() {
            return partState as ChartAxisTickState;
        },
    });
    const refs = refProps<SVGGElement>((element) => {
        ref = element;
    });
    const attrs: RenderedProps<SVGGElement> = $derived.by(() => {
        const { axis } = partState;
        return elementProps({
            rest,
            className,
            style,
            state: partState,
            own: {
                ...dataAttributes({
                    "charts-part": "axis-tick",
                    "axis-id": axis.axisId as string,
                    dimension: axis.dimension,
                    value: tick.value,
                }),
                transform:
                    axis.dimension === "x"
                        ? `translate(${tick.position} ${axis.edgePosition})`
                        : `translate(${axis.edgePosition} ${tick.position})`,
                ...refs,
            },
        });
    });
</script>

{#snippet content()}{@render children?.()}{/snippet}

{#if render}
    {@render render({ props: attrs, state: partState, children: content })}
{:else}
    <g {...attrs}>{@render content()}</g>
{/if}
