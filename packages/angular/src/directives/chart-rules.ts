import { computed, Directive, input } from "@angular/core";
import {
    type ChartRuleDatum,
    type ChartTypes,
    ruleSegments,
    type SeriesView,
} from "@fragiola/charts";
import { injectChartInternal, seriesView } from "../inject/internal.ts";
import { optionalNumber } from "../utils/host.ts";
import { bindKeyedViews } from "../utils/keyed-views.ts";

/** What the app's element for a rule is given: `let rule`. */
export interface ChartRulesContext<T extends ChartTypes = ChartTypes> {
    readonly $implicit: ChartRuleDatum<T>;
    readonly rule: ChartRuleDatum<T>;
}

/**
 * `*chartRules`: a rule series' segments, the app's element once per point that has a value and
 * a base (`<svg:path *chartRules="let rule" [chartRule]="rule" />`): a lollipop's stems, a
 * dumbbell's bars, error bars. More than `max` render none. It renders no element of its own.
 */
@Directive({ selector: "[chartRules]" })
export class ChartRules<T extends ChartTypes = ChartTypes> {
    /** the series (`*chartRules="let rule; series: series"`; default: the enclosing `[chartSeries]` item's) */
    readonly series = input<SeriesView<T> | undefined>(undefined, {
        alias: "chartRulesSeries",
    });
    /** the most rules drawn as elements (`*chartRules="let rule; max: 100"`): a series drawing more renders none. Default 5000 */
    readonly max = input<number | undefined, unknown>(undefined, {
        alias: "chartRulesMax",
        transform: optionalNumber,
    });

    constructor() {
        const internal = injectChartInternal();
        const view = seriesView(
            () => this.series() as SeriesView | undefined,
            "chartRules",
        );
        const rules = computed(() =>
            ruleSegments(view(), internal.current().data, this.max() ?? 5000),
        );
        bindKeyedViews(
            rules,
            (rule) => rule.index,
            (rule): ChartRulesContext => ({ $implicit: rule, rule }),
        );
    }

    static ngTemplateContextGuard<T extends ChartTypes>(
        _directive: ChartRules<T>,
        _context: unknown,
    ): _context is ChartRulesContext<T> {
        return true;
    }
}
