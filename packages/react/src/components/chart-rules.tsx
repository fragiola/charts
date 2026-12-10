import {
    type ChartRuleDatum,
    type ChartTypes,
    ruleSegments,
    type SeriesView,
} from "@fragiola/charts";
import * as React from "react";
import { useChartContext, useSeriesView } from "../hooks/internal.ts";
import { MemoCall } from "../utils/memo-call.tsx";
import { ChartRule } from "./chart-rule.tsx";

export interface ChartRulesProps<T extends ChartTypes = ChartTypes> {
    /** the series (default: the enclosing `Chart.Series` call's) */
    series?: SeriesView<T>;
    /**
     * called per drawn rule (default: a bare `Chart.Rule`). Pass a stable function (declared at
     * module level, or `useCallback`)
     */
    children?: (rule: ChartRuleDatum<T>) => React.ReactNode;
    /** the default rules' caps across each end, in pixels (`Chart.Rule`'s `cap`; default none) */
    cap?: number;
    /**
     * the most rules drawn as elements: a series drawing more renders none (a canvas' job).
     * Default 5000
     */
    max?: number;
}

const defaultRule = (rule: ChartRuleDatum) => <ChartRule rule={rule} />;

/**
 * `Chart.Rules`: a rule series' segments, one `Chart.Rule` (or the app's children) per point
 * that has a value and a base: a lollipop's stems, a dumbbell's bars, error bars. More than
 * `max` render none.
 */
export function ChartRules<T extends ChartTypes = ChartTypes>(
    props: ChartRulesProps<T>,
): React.ReactElement | null {
    const view = useSeriesView(props.series as SeriesView | undefined);
    const { data } = useChartContext();
    const { cap, max = 5000 } = props;
    const capped = React.useMemo(
        () =>
            cap === undefined
                ? defaultRule
                : (rule: ChartRuleDatum) => <ChartRule rule={rule} cap={cap} />,
        [cap],
    );
    const render = (props.children ?? capped) as (
        rule: ChartRuleDatum,
    ) => React.ReactNode;
    const rules = React.useMemo(
        () => ruleSegments(view, data, max),
        [data, view, max],
    );
    return (
        <>
            {rules.map((rule) => (
                <MemoCall key={rule.index} render={render} args={[rule]} />
            ))}
        </>
    );
}
