<script module lang="ts">
    import type {
        BarOrientation,
        ChartRuleDatum,
        ChartTypes,
        PointFields,
    } from "@fragiola/charts";
    import type { SvgPartProps } from "../utils/render.js";

    /** A rule's state. */
    export interface ChartRuleState<T extends ChartTypes = ChartTypes> {
        readonly rule: ChartRuleDatum<T>;
        readonly seriesId: T["seriesId"];
        /** its series' place among the document's series, from 1 (`data-series-index`) */
        readonly seriesIndex: number;
        /** which way it stands: `"vertical"`, or `"horizontal"` on a band y axis (`data-orientation`) */
        readonly orientation: BarOrientation;
        /** its point's other values, when its series has fields (`{ base }`) */
        readonly fields: PointFields | undefined;
        readonly selected: boolean;
        /** the pointer is over this rule's point */
        readonly hovered: boolean;
    }

    export type ChartRuleProps<T extends ChartTypes = ChartTypes> = SvgPartProps<
        ChartRuleState<T>,
        SVGPathElement,
        "d"
    > & {
        rule: ChartRuleDatum<T>;
        /** a cap across each end (an error bar's whiskers), its length in pixels; default none */
        cap?: number | undefined;
    };
</script>

<!--
    @component
    `Chart.Rule`: one rule's `path`, from its base end to its value end, placed by the engine, with
    a cap across each end when given one. A stroke, no fill: styled by the app (`stroke`, a
    `stroke-width`), the heads are `Chart.Points` at either `end`.
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import { pointFields, rulePath } from "@fragiola/charts";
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
        rule,
        cap = 0,
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartRuleProps<T> = $props();

    const internal = useChartInternal();
    const series = useSeriesOf(() => rule.seriesId);
    const selected = useModelValue((state) =>
        state.selection.some(
            (point) =>
                point.seriesId === rule.seriesId && point.index === rule.index,
        ),
    );
    const hovered = useEngineValue(["hover"], (engine) => {
        const target = engine.get("hover")?.target;
        return target?.seriesId === rule.seriesId && target.index === rule.index;
    });
    const refs = refProps<SVGPathElement>((element) => {
        ref = element;
    });
    const partState = $derived.by((): ChartRuleState<T> => {
        const view = series.current;
        return {
            rule,
            seriesId: rule.seriesId as T["seriesId"],
            seriesIndex: view?.index ?? 0,
            orientation: view?.orientation ?? "vertical",
            fields: pointFields(internal.chart.data.get(rule.seriesId), rule.index),
            selected: selected.current,
            hovered: hovered.current,
        };
    });
    const attrs: RenderedProps<SVGPathElement> = $derived(
        elementProps({
            rest,
            className,
            style,
            state: partState,
            own: {
                ...dataAttributes({
                    "charts-part": "rule",
                    "series-id": rule.seriesId,
                    "series-index": series.current?.index,
                    index: rule.index,
                    orientation: partState.orientation,
                    selected: partState.selected,
                    hovered: partState.hovered,
                }),
                fill: "none",
                d: rulePath(rule, cap, partState.orientation),
                ...refs,
            },
        }),
    );
</script>

{#if render}
    {@render render({ props: attrs, state: partState, children: empty })}
{:else}
    <path {...attrs} />
{/if}

{#snippet empty()}{/snippet}
