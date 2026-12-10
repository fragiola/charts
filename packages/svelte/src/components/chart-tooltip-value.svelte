<script module lang="ts">
    import type { ChartTypes, PointValueField } from "@fragiola/charts";
    import type { Snippet } from "svelte";
    import type { HtmlPartProps } from "../utils/render.js";
    import type { ChartTooltipItemState } from "./chart-tooltip-item.svelte";

    /** A tooltip value's state: its item's, and the value it shows. */
    export interface ChartTooltipValueState<T extends ChartTypes = ChartTypes>
        extends ChartTooltipItemState<T> {
        /** the field it shows (`data-field`); undefined: the point's own value */
        readonly field: PointValueField | undefined;
        readonly value: number;
        /** the axis whose format writes it */
        readonly axisId: T["axisId"] | undefined;
    }

    export type ChartTooltipValueProps<T extends ChartTypes = ChartTypes> =
        HtmlPartProps<ChartTooltipValueState<T>, HTMLSpanElement> & {
            /**
             * which value: the point's own (default), or a field its series shows beside it (a
             * range's `"base"`, a bubble's `"size"`, a ranked series' `"value"`); a field the
             * point does not have renders nothing
             */
            field?: PointValueField | undefined;
            /** the app's text for the value; default: the value as the root's `format` writes it */
            children?: Snippet | undefined;
        };
</script>

<!--
    @component
    `Chart.TooltipValue`: a `span` with one value of the point (`data-charts-part="tooltip-value"`,
    `data-field` when it is a field), inside `Chart.TooltipItem`. Without children it writes the
    value with the root's `format` (`Intl`, the app's locale), and nothing without one.
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import {
        dataAttributes,
        elementProps,
        refProps,
        type RenderedProps,
    } from "../utils/render.js";
    import {
        useTooltipContext,
        useTooltipItemContext,
    } from "../utils/tooltip-context.js";

    let {
        field,
        children,
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartTooltipValueProps<T> = $props();

    const tooltip = useTooltipContext("TooltipValue");
    const item = useTooltipItemContext("TooltipValue");
    const shown = $derived.by(() => {
        const { values } = item.state;
        return field === undefined
            ? { axisId: values.valueAxisId, value: values.value }
            : values.fields.find((entry) => entry.field === field);
    });
    const partState = $derived(
        (shown
            ? {
                  ...item.state,
                  field,
                  value: shown.value,
                  axisId: shown.axisId,
              }
            : null) as ChartTooltipValueState<T> | null,
    );
    const refs = refProps<HTMLSpanElement>((element) => {
        ref = element;
    });
    const attrs: RenderedProps<HTMLSpanElement> | null = $derived(
        partState
            ? elementProps({
                  rest,
                  className,
                  style,
                  state: partState,
                  own: {
                      ...dataAttributes({
                          "charts-part": "tooltip-value",
                          field: partState.field,
                      }),
                      ...refs,
                  },
              })
            : null,
    );
</script>

{#snippet content()}{#if children}{@render children()}{:else if shown}{tooltip.text?.(shown.axisId as string | undefined, shown.value)}{/if}{/snippet}

{#if partState && attrs}
    {#if render}
        {@render render({ props: attrs, state: partState, children: content })}
    {:else}
        <span {...attrs}>{@render content()}</span>
    {/if}
{/if}
