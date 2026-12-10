import {
    type ChartRuleDatum,
    type ChartTypes,
    ruleSegments,
    type SeriesView,
} from "@fragiola/charts";
import { computed, h } from "vue";
import { useChartInternal, useSeriesView } from "../composables/internal.ts";
import { MemoCall, memoSlot, type ScopeNames } from "../utils/memo-call.ts";
import {
    type ChartComponent,
    definePrimitive,
    type SlotFunction,
} from "../utils/primitive.ts";
import { ChartRule } from "./chart-rule.ts";

export interface ChartRulesProps<T extends ChartTypes = ChartTypes> {
    /** the series (default: the enclosing `Chart.Series` call's) */
    series?: SeriesView<T> | undefined;
    /** the default rules' caps across each end, in pixels (`Chart.Rule`'s `cap`; default none) */
    cap?: number | undefined;
    /** the most rules drawn as elements: a series drawing more renders none. Default 5000 */
    max?: number | undefined;
}

export interface ChartRulesSlots<T extends ChartTypes = ChartTypes> {
    /** called per drawn rule (`<Chart.Rule :rule="rule" />`); without it, a bare `Chart.Rule` */
    default?: SlotFunction<{ rule: ChartRuleDatum<T> }>;
}

const NAMES: ScopeNames = ["rule"];

/**
 * `Chart.Rules`: a rule series' segments, one `Chart.Rule` (or the app's slot) per point that has
 * a value and a base: a lollipop's stems, a dumbbell's bars, error bars. More than `max` render
 * none. It renders no element of its own.
 */
export const ChartRules: ChartComponent<ChartRulesProps, ChartRulesSlots> =
    definePrimitive<ChartRulesProps, ChartRulesSlots>(
        "Rules",
        ["series", "cap", "max"],
        (props, { slots }) => {
            const internal = useChartInternal();
            const view = useSeriesView(() => props.series);
            const render = memoSlot(slots);
            const capped = computed(() => {
                const cap = props.cap;
                return (scope: { rule: ChartRuleDatum }) =>
                    h(ChartRule, {
                        rule: scope.rule,
                        ...(cap !== undefined ? { cap } : {}),
                    });
            });
            const rules = computed(() =>
                ruleSegments(
                    view.value,
                    internal.current.value.data,
                    props.max ?? 5000,
                ),
            );
            return () => {
                const call = render() ?? capped.value;
                return rules.value.map((rule) =>
                    h(MemoCall, {
                        key: rule.index,
                        render: call,
                        names: NAMES,
                        a: rule,
                    }),
                );
            };
        },
    );
